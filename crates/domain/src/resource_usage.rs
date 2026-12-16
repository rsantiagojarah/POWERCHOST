use std::collections::HashSet;

use rust_decimal::Decimal;
use serde::Serialize;

use crate::decimal::{money, rounded_money};
use crate::resources::{resource_amounts, PendingContributions};
use crate::{
    effective_resource_prices, preview_budget, Budget, BudgetIssue, ComponentMode, Footer,
    Resource, ResourceKind,
};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ResourceUsage {
    pub resource_id: String,
    pub unit_price: Option<String>,
    pub quantity: Option<String>,
    pub partial: Option<String>,
}

/// Consolida el uso directo en un subpresupuesto. Un valor pendiente se devuelve como nulo.
pub fn preview_resource_usage(
    budget: &Budget,
    resources: &[Resource],
    sub_budget_id: &str,
) -> Result<Vec<ResourceUsage>, String> {
    let scope = scoped_budget(budget, sub_budget_id)?;
    let preview = preview_budget(&scope, resources)?;
    let pending = pending_contributions(&scope, resources, &preview.issues);
    let rows = resource_amounts(&scope, &preview.totals, &pending)?;
    let prices = effective_resource_prices(&scope)?;
    Ok(rows
        .into_iter()
        .map(|row| ResourceUsage {
            unit_price: prices.get(row.resource_id.as_str()).copied().map(money),
            resource_id: row.resource_id,
            quantity: row
                .quantity
                .map(|quantity| quantity.normalize().to_string()),
            partial: row
                .rounded_amount
                .or_else(|| row.amount.map(|amount| money(rounded_money(amount)))),
        })
        .collect())
}

fn scoped_budget(budget: &Budget, sub_budget_id: &str) -> Result<Budget, String> {
    let sub_budget = budget
        .sub_budgets
        .iter()
        .find(|sub_budget| sub_budget.id == sub_budget_id)
        .ok_or_else(|| {
            format!("El subpresupuesto «{sub_budget_id}» no pertenece al presupuesto.")
        })?;
    let roots: HashSet<_> = sub_budget
        .nodes
        .iter()
        .filter_map(|node| node.analysis_id.as_deref())
        .collect();
    let used_analyses = crate::analysis_graph::reachable(&budget.analyses, roots.into_iter());
    let analyses: Vec<_> = budget
        .analyses
        .iter()
        .filter(|analysis| used_analyses.contains(analysis.id.as_str()))
        .cloned()
        .collect();
    let used_resources: HashSet<_> = analyses
        .iter()
        .flat_map(|analysis| {
            analysis
                .components
                .iter()
                .map(|part| part.resource_id.as_str())
        })
        .collect();
    let prices = budget
        .prices
        .iter()
        .filter(|price| used_resources.contains(price.resource_id.as_str()))
        .cloned()
        .collect();
    Ok(Budget {
        id: budget.id.clone(),
        name: budget.name.clone(),
        currency: budget.currency.clone(),
        status: budget.status,
        workday_hours: budget.workday_hours.clone(),
        direct_administration: budget.direct_administration,
        consecutive_items: budget.consecutive_items,
        sub_budgets: vec![sub_budget.clone()],
        prices,
        analyses,
        footer: Footer {
            overhead_percent: "0".into(),
            profit_percent: "0".into(),
            tax_percent: if budget.direct_administration {
                budget.footer.tax_percent.clone()
            } else {
                "0".into()
            },
        },
    })
}

fn pending_contributions<'a>(
    budget: &'a Budget,
    resources: &[Resource],
    issues: &'a [BudgetIssue],
) -> PendingContributions<'a> {
    let mut pending: PendingContributions<'_> = issues
        .iter()
        .filter_map(|issue| {
            let key = (issue.analysis_id.as_str(), issue.component_id.as_deref()?);
            Some((key, issue.quantity.as_deref()))
        })
        .collect();
    if pending.is_empty() {
        return pending;
    }

    let labor: HashSet<_> = resources
        .iter()
        .filter(|resource| resource.kind == ResourceKind::Labor)
        .map(|resource| resource.id.as_str())
        .collect();
    for analysis in &budget.analyses {
        let analysis_id = analysis.id.as_str();
        let incomplete_labor = analysis.components.iter().any(|part| {
            part.mode != ComponentMode::PercentLabor
                && labor.contains(part.resource_id.as_str())
                && pending
                    .get(&(analysis_id, part.id.as_str()))
                    .is_some_and(|quantity| *quantity != Some("0"))
        });
        if incomplete_labor {
            for part in &analysis.components {
                // Un porcentaje cero genera un parcial cero, incluso con mano de obra pendiente.
                if part.mode == ComponentMode::PercentLabor
                    && Decimal::from_str_exact(&part.factor).is_ok_and(|factor| !factor.is_zero())
                {
                    pending.insert((analysis_id, part.id.as_str()), None);
                }
            }
        }
    }
    pending
}
