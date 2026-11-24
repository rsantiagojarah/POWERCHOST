use std::collections::HashMap;

use rust_decimal::Decimal;

use crate::decimal::{add, multiply};
use crate::{Budget, BudgetTotals, ComponentMode};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResourceContribution {
    pub resource_id: String,
    pub quantity: Decimal,
    pub amount: Decimal,
}

pub(crate) type PendingContributions<'a> = HashMap<(&'a str, &'a str), Option<&'a str>>;

pub(crate) struct ResourceAmounts {
    pub resource_id: String,
    pub quantity: Option<Decimal>,
    pub amount: Option<Decimal>,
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

    for node in budget
        .sub_budgets
        .iter()
        .flat_map(|sub_budget| &sub_budget.nodes)
    {
        let Some(analysis_id) = node.analysis_id.as_deref() else {
            continue;
        };
        let Some(analysis) = analyses.get(analysis_id) else {
            return Err(format!(
                "Partida «{}»: no existe el análisis «{analysis_id}».",
                node.code
            ));
        };
        let result = calculated.get(analysis_id).ok_or_else(|| {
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
        let mut values = result.components.iter().peekable();
        for component in &analysis.components {
            let value = values.next_if(|value| value.id == component.id);
            let (unit_quantity, unit_amount) =
                if let Some(&known_quantity) = pending.get(&(analysis_id, component.id.as_str())) {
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
            let position = *resource_positions
                .entry(component.resource_id.as_str())
                .or_insert_with(|| {
                    let position = contributions.len();
                    contributions.push(ResourceAmounts {
                        resource_id: component.resource_id.clone(),
                        quantity: Some(Decimal::ZERO),
                        amount: Some(Decimal::ZERO),
                    });
                    position
                });
            let entry = &mut contributions[position];
            let field = format!("Consolidado del insumo «{}»", entry.resource_id);
            add_contribution(&mut entry.amount, quantity, unit_amount, &field)?;
            if component.mode != ComponentMode::PercentLabor {
                add_contribution(&mut entry.quantity, quantity, unit_quantity, &field)?;
            }
        }
        if values.next().is_some() {
            return Err(incomplete_analysis(&analysis.name));
        }
    }

    Ok(contributions)
}

fn incomplete_analysis(name: &str) -> String {
    format!("APU «{name}»: el cálculo de los aportes está incompleto.")
}

fn add_contribution(
    total: &mut Option<Decimal>,
    quantity: Option<Decimal>,
    unit_amount: Option<&str>,
    field: &str,
) -> Result<(), String> {
    let unit_amount = unit_amount
        .map(|amount| calculated_decimal(amount, field))
        .transpose()?;
    match (total.as_mut(), quantity, unit_amount) {
        (Some(total), Some(quantity), Some(unit_amount)) => {
            let contribution = multiply(quantity, unit_amount, field)?;
            *total = add(*total, contribution, field)?;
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
