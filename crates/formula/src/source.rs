use std::collections::{HashMap, HashSet};

use powerchost_domain::{
    active_lines, calculate_budget, consolidate_resources, prepare_polynomial_footer,
    resolved_footer, Budget, FooterScope, Resource,
};
use rust_decimal::Decimal;

use crate::amounts::{add, IndexAmounts};
use crate::FormulaDefinition;

pub(crate) fn index_amounts(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
) -> Result<IndexAmounts, String> {
    let mut scope = scoped_budget(budget, &definition.sub_budget_ids)?;
    let by_id: HashMap<_, _> = resources.iter().map(|r| (r.id.as_str(), r)).collect();
    let mut amounts = IndexAmounts::new();
    let overhead = definition.overhead_profit_index.as_deref();
    match scope.footer.scope {
        FooterScope::PerSubBudget => {
            // Cada pie individual se calcula sobre su propio costo directo.
            let footer = resolved_footer(&scope);
            scope.footer.sub_footers.clear();
            for sub in std::mem::take(&mut scope.sub_budgets) {
                scope.footer.lines = active_lines(&footer, Some(&sub.id)).to_vec();
                scope.sub_budgets = vec![sub];
                accumulate(&mut scope, resources, &by_id, overhead, &mut amounts)?;
            }
        }
        FooterScope::SummaryOnly if !definition.sub_budget_ids.is_empty() => {
            scope.footer.lines =
                powerchost_domain::classic_footer_lines(&scope.footer, scope.direct_administration);
            scope.footer.lines.truncate(1);
            accumulate(&mut scope, resources, &by_id, None, &mut amounts)?;
        }
        // Un desagregado común se cuenta una sola vez para todo el alcance.
        _ => accumulate(&mut scope, resources, &by_id, overhead, &mut amounts)?,
    }
    Ok(amounts)
}

fn accumulate(
    scope: &mut Budget,
    resources: &[Resource],
    by_id: &HashMap<&str, &Resource>,
    overhead_index: Option<&str>,
    amounts: &mut IndexAmounts,
) -> Result<(), String> {
    // Los gastos generales y la utilidad se toman del pie del alcance elegido.
    // Las incidencias usan el precio de los insumos y excluyen el impuesto del pie.
    prepare_polynomial_footer(scope, overhead_index.is_some());
    let totals = calculate_budget(scope, resources)?;
    let contributions = consolidate_resources(scope, &totals)?;
    for contribution in contributions {
        if contribution.amount.is_zero() {
            continue;
        }
        let resource = by_id[contribution.resource_id.as_str()];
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
        add_amount(amounts, index, contribution.amount)?;
    }

    if let Some(index) = overhead_index {
        let index = index.trim();
        if index.is_empty() {
            return Err("Indique un índice unificado para gastos generales y utilidad.".into());
        }
        let overhead = parse_money(&totals.overhead)?;
        let profit = parse_money(&totals.profit)?;
        let amount = add(overhead, profit)?;
        if !amount.is_zero() {
            add_amount(amounts, index, amount)?;
        }
    }
    Ok(())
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
