use std::collections::HashMap;

use powerchost_domain::{Budget, BudgetTotals, FooterLineKind};

use crate::amounts::{allocate, cents, money, sum};
use crate::planning_footer_formula::{format_signed, series_by_line, signed};
use crate::planning_values::{
    append_progress, append_summary as append, cumulative_series, total, AmountScale,
};
use crate::{summarize, CalendarTotal, PlanningReport};

pub(crate) fn value_footer<'a>(
    report: &mut PlanningReport,
    budget: &Budget,
    totals: &BudgetTotals,
    direct: Vec<u128>,
    mut time: impl Iterator<Item = &'a Vec<u128>>,
) -> Result<(), String> {
    if let Some(error) = &totals.footer_error {
        return Err(error.clone());
    }
    if total(&direct)? != cents(&totals.direct_cost)? {
        return Err("Los importes de las partidas no concilian con el costo directo.".into());
    }
    let amounts = if budget.footer.lines.is_empty() {
        let summary = summarize(totals, direct)?;
        let amounts = to_cents(&summary[5])?;
        for line in summary {
            append(report, line.label, line.total, line.values);
        }
        amounts
    } else {
        let weights = if total(&direct)? == 0 {
            time.try_fold(vec![0; direct.len()], |running, next| sum(&running, next))?
        } else {
            direct.clone()
        };
        configured_footer(report, budget, totals, &direct, &weights)?
    };
    (report.cumulative, report.percent) = cumulative_series(&amounts, AmountScale::Money)?;
    if !budget.footer.lines.is_empty() {
        let cumulative = report.cumulative.clone();
        append(report, "Total acumulado", totals.total.clone(), cumulative);
    }
    append_progress(report)
}

fn configured_footer(
    report: &mut PlanningReport,
    budget: &Budget,
    totals: &BudgetTotals,
    direct: &[u128],
    weights: &[u128],
) -> Result<Vec<u128>, String> {
    let lines = totals
        .footer_lines
        .iter()
        .map(|line| (line.id.as_str(), line))
        .collect::<HashMap<_, _>>();
    let shown = budget
        .footer
        .lines
        .iter()
        .filter(|line| {
            !matches!(
                line.kind,
                FooterLineKind::Separator | FooterLineKind::ThickSeparator
            )
        })
        .map(|line| {
            let value = lines
                .get(line.id.as_str())
                .ok_or_else(|| format!("Falta calcular «{}» en el pie.", line.description))?;
            if value.pending {
                return Err(format!(
                    "Completa «{}» en el pie del presupuesto.",
                    line.description
                ));
            }
            Ok((line, signed(&value.amount)?))
        })
        .collect::<Result<Vec<_>, String>>()?;
    let resolved = series_by_line(shown.clone(), direct, weights)?;
    let declared_total = cents(&totals.total)?;
    let total_line = shown
        .iter()
        .find(|(line, _)| line.variable.eq_ignore_ascii_case("PT"));
    let from_formula = total_line
        .and_then(|(line, _)| resolved.get(line.id.as_str()))
        .and_then(|values| {
            values
                .iter()
                .map(|&amount| u128::try_from(amount))
                .collect::<Result<Vec<_>, _>>()
                .ok()
        });
    let total_values = match from_formula {
        Some(values) if total(&values)? == declared_total => values,
        _ => allocate(declared_total, weights)?,
    };
    if !shown
        .iter()
        .any(|(line, _)| line.variable.eq_ignore_ascii_case("CD"))
    {
        append(
            report,
            "Costo directo",
            totals.direct_cost.clone(),
            direct.iter().copied().map(money).collect(),
        );
    }
    for (line, amount) in &shown {
        let (total, values) = if line.variable.eq_ignore_ascii_case("PT") {
            (
                totals.total.clone(),
                total_values.iter().copied().map(money).collect(),
            )
        } else {
            (
                format_signed(*amount),
                resolved[line.id.as_str()]
                    .iter()
                    .copied()
                    .map(format_signed)
                    .collect(),
            )
        };
        append(report, &line.description, total, values);
    }
    if total_line.is_none() {
        append(
            report,
            "Presupuesto total",
            totals.total.clone(),
            total_values.iter().copied().map(money).collect(),
        );
    }
    Ok(total_values)
}

fn to_cents(line: &CalendarTotal) -> Result<Vec<u128>, String> {
    line.values.iter().map(|value| cents(value)).collect()
}
