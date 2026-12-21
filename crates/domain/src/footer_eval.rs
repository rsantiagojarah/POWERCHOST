use std::collections::{HashMap, HashSet};

use rust_decimal::Decimal;

use crate::decimal::{money, rounded_money};
use crate::footer::resolved_footer;
use crate::footer_breakdown::{breakdown_total, pending_label};
use crate::footer_formula::evaluate_formula;
use crate::{Budget, FooterBreakdownKind, FooterLine, FooterLineKind, FooterLineTotals};

pub(crate) struct FooterEval {
    pub lines: Vec<FooterLineTotals>,
    pub overhead: Decimal,
    pub profit: Decimal,
    pub subtotal: Decimal,
    pub tax: Decimal,
    pub total: Decimal,
    pub pending: bool,
}

pub(crate) fn evaluate_footer(
    budget: &Budget,
    direct_cost: Decimal,
    allow_pending: bool,
    prices: &HashMap<&str, Decimal>,
    analyses: &HashMap<&str, (Decimal, bool)>,
) -> Result<FooterEval, String> {
    let mut footer = resolved_footer(budget);
    // Resolver sobre la copia. Las filas manuales antiguas conservan su precio.
    for line in &mut footer.lines {
        let Some(detail) = line.breakdown.as_mut() else {
            continue;
        };
        for row in &mut detail.rows {
            let price = match row.kind {
                FooterBreakdownKind::Resource if row.resource_id.is_some() => row
                    .resource_id
                    .as_deref()
                    .and_then(|id| prices.get(id))
                    .copied(),
                FooterBreakdownKind::Analysis if row.analysis_id.is_some() => row
                    .analysis_id
                    .as_deref()
                    .and_then(|id| analyses.get(id))
                    .and_then(|(unit, pending)| (!pending).then_some(*unit)),
                _ => continue,
            };
            row.price = price.map(money).unwrap_or_default();
        }
    }
    let calculated = calculate_lines(&footer.lines, direct_cost, budget.direct_administration)?;
    if calculated.pending && !allow_pending {
        return Err(
            "Completa las cantidades, precios o vínculos pendientes del pie de presupuesto.".into(),
        );
    }
    Ok(calculated)
}

fn calculate_lines(
    lines: &[FooterLine],
    direct_cost: Decimal,
    direct_administration: bool,
) -> Result<FooterEval, String> {
    let mut values: HashMap<String, Decimal> = HashMap::new();
    values.insert("CD".into(), rounded_money(direct_cost));
    let mut declared = HashSet::new();
    for line in lines.iter().filter(|line| !line.variable.is_empty()) {
        if !declared.insert(line.variable.to_ascii_uppercase()) {
            return Err(format!("Variable de pie repetida «{}».", line.variable));
        }
    }
    let mut remaining: Vec<&FooterLine> = lines.iter().collect();
    let mut totals = Vec::new();
    let mut pending = false;
    let mut pending_names = HashSet::new();
    let mut details = HashMap::new();
    let mut guard = 0;
    while !remaining.is_empty() {
        guard += 1;
        if guard > lines.len() + 2 {
            return Err("El pie de presupuesto tiene un ciclo entre fórmulas.".into());
        }
        let mut progressed = false;
        remaining.retain(|line| {
            match evaluate_line(
                line,
                direct_cost,
                direct_administration,
                &values,
                &declared,
                &mut details,
            ) {
                Ok(Some((amount, line_pending, shown))) => {
                    let line_pending = line_pending
                        || (line.kind == FooterLineKind::Calculation
                            && line
                                .formula
                                .split(|c: char| !c.is_ascii_alphanumeric())
                                .any(|name| pending_names.contains(&name.to_ascii_uppercase())));
                    if !line.variable.is_empty() {
                        values.insert(line.variable.to_ascii_uppercase(), amount);
                        if line_pending {
                            pending_names.insert(line.variable.to_ascii_uppercase());
                        }
                    }
                    pending |= line_pending;
                    let shown = if line_pending {
                        Ok("???".to_owned())
                    } else {
                        shown
                    };
                    totals.push((*line, shown, line_pending));
                    progressed = true;
                    false
                }
                Ok(None) => true,
                Err(error) => {
                    totals.push((*line, Err(error), false));
                    progressed = true;
                    false
                }
            }
        });
        if !progressed {
            return Err("El pie de presupuesto tiene un ciclo entre fórmulas.".into());
        }
        if let Some((_, Err(error), _)) = totals.iter().find(|(_, result, _)| result.is_err()) {
            return Err(error.clone());
        }
    }
    let ordered = lines
        .iter()
        .filter_map(|line| {
            totals
                .iter()
                .find(|(item, _, _)| item.id == line.id)
                .map(|(_, amount, pending)| FooterLineTotals {
                    id: line.id.clone(),
                    amount: amount.clone().unwrap_or_default(),
                    pending: *pending,
                    details: details.remove(&line.id).unwrap_or_default(),
                })
        })
        .collect::<Vec<_>>();
    let overhead = named(&values, "GG");
    let profit = named(&values, "UT");
    let tax = if direct_administration {
        Decimal::ZERO
    } else {
        named(&values, "IGV")
    };
    let subtotal = values
        .get("ST")
        .copied()
        .unwrap_or(direct_cost + overhead + profit);
    let total = values.get("PT").copied().unwrap_or(subtotal + tax);
    Ok(FooterEval {
        lines: ordered,
        overhead,
        profit,
        subtotal: rounded_money(subtotal),
        tax,
        total: rounded_money(total),
        pending,
    })
}

fn evaluate_line(
    line: &FooterLine,
    direct_cost: Decimal,
    _direct_administration: bool,
    values: &HashMap<String, Decimal>,
    declared: &HashSet<String>,
    details: &mut HashMap<String, Vec<crate::FooterDetailTotals>>,
) -> Result<Option<(Decimal, bool, Result<String, String>)>, String> {
    match line.kind {
        FooterLineKind::Separator | FooterLineKind::ThickSeparator => {
            Ok(Some((Decimal::ZERO, false, Ok(String::new()))))
        }
        FooterLineKind::Breakdown => {
            let breakdown = line
                .breakdown
                .as_ref()
                .ok_or_else(|| format!("La línea «{}» no tiene desagregado.", line.description))?;
            let total = breakdown_total(breakdown, &line.description)?;
            details.insert(line.id.clone(), total.details);
            Ok(Some((
                rounded_money(total.amount),
                total.pending,
                Ok(pending_label(total.pending, total.amount)),
            )))
        }
        FooterLineKind::Calculation => {
            if line.variable.eq_ignore_ascii_case("CD") && line.formula.trim().is_empty() {
                let amount = rounded_money(direct_cost);
                return Ok(Some((amount, false, Ok(money(amount)))));
            }
            if line.formula.trim().is_empty() {
                // El asistente de administración directa reserva una fila EX sin concepto.
                if line.variable.eq_ignore_ascii_case("EX") && line.description.trim().is_empty() {
                    return Ok(Some((Decimal::ZERO, false, Ok(money(Decimal::ZERO)))));
                }
                return Err(format!("Falta la fórmula de «{}».", line.description));
            }
            if !dependencies_ready(&line.formula, values, declared) {
                return Ok(None);
            }
            let pairs: Vec<_> = values.iter().map(|(k, v)| (k.clone(), *v)).collect();
            let amount = rounded_money(evaluate_formula(
                &line.formula,
                &line.percent,
                &pairs,
                &format!("Línea «{}»", line.description),
            )?);
            Ok(Some((amount, false, Ok(money(amount)))))
        }
    }
}

fn dependencies_ready(
    formula: &str,
    values: &HashMap<String, Decimal>,
    declared: &HashSet<String>,
) -> bool {
    let mut name = String::new();
    let mut names = HashSet::new();
    for current in formula.chars().chain(std::iter::once(' ')) {
        if current.is_ascii_alphanumeric() {
            name.push(current);
        } else if !name.is_empty() {
            names.insert(name.to_ascii_uppercase());
            name.clear();
        }
    }
    names.iter().all(|name| {
        name.chars().all(|c| c.is_ascii_digit())
            || values.contains_key(name)
            || name == "CD"
            || !declared.contains(name)
    })
}

fn named(values: &HashMap<String, Decimal>, key: &str) -> Decimal {
    values.get(key).copied().unwrap_or(Decimal::ZERO)
}
