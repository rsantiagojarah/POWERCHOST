use std::collections::{HashMap, HashSet};

use powerchost_domain::{calculate_budget, consolidate_resources, Budget, Resource};
use rust_decimal::Decimal;

use crate::amounts::{add, IndexAmounts};
use crate::FormulaDefinition;

pub(crate) fn index_amounts(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
) -> Result<IndexAmounts, String> {
    let mut scope = scoped_budget(budget, &definition.sub_budget_ids)?;
    // Los gastos generales y la utilidad se toman del pie del alcance elegido.
    // Las incidencias usan el precio de los insumos y excluyen el impuesto del pie.
    if !scope.direct_administration {
        scope.footer.tax_percent = "0".into();
    }
    if definition.overhead_profit_index.is_none() {
        scope.footer.overhead_percent = "0".into();
        scope.footer.profit_percent = "0".into();
    }
    let totals = calculate_budget(&scope, resources)?;
    let contributions = consolidate_resources(&scope, &totals)?;
    let resources: HashMap<_, _> = resources
        .iter()
        .map(|resource| (resource.id.as_str(), resource))
        .collect();
    let mut amounts = IndexAmounts::new();
    for contribution in contributions {
        if contribution.amount.is_zero() {
            continue;
        }
        let resource = resources[contribution.resource_id.as_str()];
        let index = resource
            .unified_index
            .as_deref()
            .map(str::trim)
            .filter(|index| !index.is_empty())
            .ok_or_else(|| {
                format!(
                    "El insumo «{}» requiere un índice unificado.",
                    resource.name
                )
            })?;
        add_amount(&mut amounts, index, contribution.amount)?;
    }

    if let Some(index) = &definition.overhead_profit_index {
        let index = index.trim();
        if index.is_empty() {
            return Err("Indique un índice unificado para gastos generales y utilidad.".into());
        }
        let overhead = parse_money(&totals.overhead)?;
        let profit = parse_money(&totals.profit)?;
        let amount = add(overhead, profit)?;
        if !amount.is_zero() {
            add_amount(&mut amounts, index, amount)?;
        }
    }
    Ok(amounts)
}

fn scoped_budget(budget: &Budget, sub_budget_ids: &[String]) -> Result<Budget, String> {
    let mut scope = budget.clone();
    if sub_budget_ids.is_empty() {
        return Ok(scope);
    }

    let available: HashSet<_> = budget
        .sub_budgets
        .iter()
        .map(|sub_budget| sub_budget.id.as_str())
        .collect();
    let mut selected = HashSet::with_capacity(sub_budget_ids.len());
    for id in sub_budget_ids {
        if !available.contains(id.as_str()) {
            return Err(format!(
                "El subpresupuesto «{id}» no pertenece a este presupuesto."
            ));
        }
        if !selected.insert(id.as_str()) {
            return Err(format!(
                "El subpresupuesto «{id}» está repetido en la fórmula."
            ));
        }
    }
    scope
        .sub_budgets
        .retain(|sub_budget| selected.contains(sub_budget.id.as_str()));
    Ok(scope)
}

fn add_amount(amounts: &mut IndexAmounts, index: &str, amount: Decimal) -> Result<(), String> {
    let value = amounts.entry(index.into()).or_default();
    *value = add(*value, amount)?;
    Ok(())
}

fn parse_money(amount: &str) -> Result<Decimal, String> {
    Decimal::from_str_exact(amount)
        .map_err(|_| "El importe del pie del presupuesto es inválido.".into())
}
