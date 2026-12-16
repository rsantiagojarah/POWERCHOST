use std::collections::HashMap;

use rust_decimal::Decimal;

use crate::wide_quantity::WideQuantity;
use crate::{Budget, BudgetTotals, ComponentMode};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResourceContribution {
    pub resource_id: String,
    pub quantity: Decimal,
    pub amount: Decimal,
    pub rounded_amount: Option<String>,
}

pub(crate) type PendingContributions<'a> = HashMap<(&'a str, &'a str), Option<&'a str>>;

pub(crate) struct ResourceAmounts {
    pub resource_id: String,
    pub quantity: Option<Decimal>,
    pub amount: Option<Decimal>,
    pub rounded_amount: Option<String>,
}

struct WideAmounts {
    resource_id: String,
    quantity: Option<WideQuantity>,
    amount: Option<WideQuantity>,
}

/// Consolida los aportes unitarios por insumo según las partidas que los usan.
///
/// Usa los parciales del APU y el metrado de `totals` sin redondeo adicional.
/// El redondeo por partida puede producir diferencias frente al costo directo.
/// El orden corresponde a la primera aparición en las partidas y sus componentes.
pub fn consolidate_resources(
    budget: &Budget,
    totals: &BudgetTotals,
) -> Result<Vec<ResourceContribution>, String> {
    resource_amounts(budget, totals, &PendingContributions::new())?
        .into_iter()
        .map(|entry| match (entry.quantity, entry.amount) {
            (Some(quantity), Some(amount)) => Ok(ResourceContribution {
                resource_id: entry.resource_id,
                quantity,
                amount,
                rounded_amount: entry.rounded_amount,
            }),
            _ => Err(format!(
                "El cálculo del insumo «{}» está incompleto.",
                entry.resource_id
            )),
        })
        .collect()
}

pub(crate) fn resource_amounts(
    budget: &Budget,
    totals: &BudgetTotals,
    pending: &PendingContributions<'_>,
) -> Result<Vec<ResourceAmounts>, String> {
    let reachable = crate::analysis_graph::reachable(
        &budget.analyses,
        budget.sub_budgets.iter().flat_map(|sub| {
            sub.nodes
                .iter()
                .filter_map(|node| node.analysis_id.as_deref())
        }),
    );
    if budget
        .analyses
        .iter()
        .filter(|a| reachable.contains(a.id.as_str()))
        .all(|a| a.components.iter().all(|c| c.sub_analysis_id.is_none()))
    {
        return crate::resources_direct::resource_amounts(budget, totals, pending);
    }
    let analyses: HashMap<_, _> = budget
        .analyses
        .iter()
        .map(|apu| (apu.id.as_str(), apu))
        .collect();
    let calculated: HashMap<_, _> = totals
        .analyses
        .iter()
        .map(|apu| (apu.id.as_str(), apu))
        .collect();
    let quantities: HashMap<_, _> = totals
        .nodes
        .iter()
        .map(|node| (node.id.as_str(), &node.quantity))
        .collect();
    let mut contributions = Vec::new();
    let mut resource_positions = HashMap::new();
    let mut scales: HashMap<&str, Option<WideQuantity>> = HashMap::new();
    let mut roots = Vec::new();

    for node in budget
        .sub_budgets
        .iter()
        .flat_map(|sub_budget| &sub_budget.nodes)
    {
        let Some(analysis_id) = node.analysis_id.as_deref() else {
            continue;
        };
        if !analyses.contains_key(analysis_id) {
            return Err(format!(
                "Partida «{}»: no existe el análisis «{analysis_id}».",
                node.code
            ));
        }
        calculated.get(analysis_id).ok_or_else(|| {
            format!(
                "Partida «{}»: falta calcular el análisis «{analysis_id}».",
                node.code
            )
        })?;
        let quantity = quantities
            .get(node.id.as_str())
            .ok_or_else(|| format!("Partida «{}»: falta calcular su metrado.", node.code))?;
        let quantity = (!quantity.is_empty())
            .then(|| calculated_decimal(quantity, "Metrado de la partida"))
            .transpose()?;
        roots.push(analysis_id);
        add_contribution(
            scales
                .entry(analysis_id)
                .or_insert_with(|| Some(WideQuantity::zero())),
            quantity.map(WideQuantity::from_decimal).as_ref(),
            Some("1"),
            "Metrado del análisis",
        )?;
    }

    for id in crate::analysis_graph::parent_first(&budget.analyses, &roots)? {
        let analysis = analyses[id];
        let result = calculated
            .get(id)
            .ok_or_else(|| incomplete_analysis(&analysis.name))?;
        let quantity = scales
            .remove(id)
            .unwrap_or_else(|| Some(WideQuantity::zero()));
        let mut values = result.components.iter().peekable();
        for component in &analysis.components {
            let value = values.next_if(|value| value.id == component.id);
            let (unit_quantity, unit_amount) = if let Some(&known_quantity) =
                pending.get(&(analysis.id.as_str(), component.id.as_str()))
            {
                (known_quantity, (known_quantity == Some("0")).then_some("0"))
            } else if let Some(value) = value {
                (Some(value.quantity.as_str()), Some(value.partial.as_str()))
            } else {
                return Err(if values.peek().is_some() {
                    format!(
                        "APU «{}»: los aportes calculados no corresponden al análisis.",
                        analysis.name
                    )
                } else {
                    incomplete_analysis(&analysis.name)
                });
            };
            if let Some(child_id) = component.sub_analysis_id.as_deref() {
                add_contribution(
                    scales
                        .entry(child_id)
                        .or_insert_with(|| Some(WideQuantity::zero())),
                    quantity.as_ref(),
                    unit_quantity,
                    "Cantidad de subpartida",
                )?;
                continue;
            }
            let position = *resource_positions
                .entry(component.resource_id.as_str())
                .or_insert_with(|| {
                    let position = contributions.len();
                    contributions.push(WideAmounts {
                        resource_id: component.resource_id.clone(),
                        quantity: Some(WideQuantity::zero()),
                        amount: Some(WideQuantity::zero()),
                    });
                    position
                });
            let entry = &mut contributions[position];
            let field = format!("Consolidado del insumo «{}»", entry.resource_id);
            add_contribution(&mut entry.amount, quantity.as_ref(), unit_amount, &field)?;
            if component.mode != ComponentMode::PercentLabor {
                add_contribution(
                    &mut entry.quantity,
                    quantity.as_ref(),
                    unit_quantity,
                    &field,
                )?;
            }
        }
        if values.next().is_some() {
            return Err(incomplete_analysis(&analysis.name));
        }
    }

    contributions
        .into_iter()
        .map(|entry| {
            let field = format!("Consolidado del insumo «{}»", entry.resource_id);
            Ok(ResourceAmounts {
                resource_id: entry.resource_id,
                quantity: entry.quantity.map(|v| v.as_decimal(&field)).transpose()?,
                rounded_amount: entry.amount.as_ref().map(|v| v.money()).transpose()?,
                amount: entry.amount.map(|v| v.as_decimal(&field)).transpose()?,
            })
        })
        .collect()
}

fn incomplete_analysis(name: &str) -> String {
    format!("APU «{name}»: el cálculo de los aportes está incompleto.")
}

fn add_contribution(
    total: &mut Option<WideQuantity>,
    quantity: Option<&WideQuantity>,
    unit_amount: Option<&str>,
    field: &str,
) -> Result<(), String> {
    let unit_amount = unit_amount
        .map(|amount| calculated_decimal(amount, field))
        .transpose()?
        .map(WideQuantity::from_decimal);
    match (total.as_mut(), quantity, unit_amount) {
        (Some(total), Some(quantity), Some(unit_amount)) => {
            total.add_assign(&quantity.multiply(&unit_amount)?)?;
        }
        (_, Some(quantity), None) if quantity.is_zero() => {}
        (_, None, Some(unit_amount)) if unit_amount.is_zero() => {}
        (_, None, _) | (_, _, None) => *total = None,
        _ => {}
    }
    Ok(())
}

fn calculated_decimal(value: &str, field: &str) -> Result<Decimal, String> {
    Decimal::from_str_exact(value)
        .map_err(|_| format!("{field}: el valor calculado está fuera de rango."))
}
