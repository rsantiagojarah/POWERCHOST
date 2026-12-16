use std::collections::{HashMap, HashSet};

use rust_decimal::Decimal;

use crate::analysis::{calculate_analysis, empty_analysis_issue, has_pending_inputs};
use crate::decimal::{add, money, multiply, parse, percent, rounded_money, QUANTITY_SCALE};
use crate::hierarchy::Hierarchy;
use crate::validation::{resource_index, validate_budget, BudgetValidation};
use crate::{
    Budget, BudgetIssue, BudgetIssueKind, BudgetPreview, BudgetTotals, Measurement,
    MeasurementKind, Node, NodeKind, NodeTotals, Resource,
};

pub fn calculate_budget(budget: &Budget, resources: &[Resource]) -> Result<BudgetTotals, String> {
    calculate(budget, resources, false).map(|result| result.totals)
}

pub fn preview_budget(budget: &Budget, resources: &[Resource]) -> Result<BudgetPreview, String> {
    calculate(budget, resources, true)
}

fn calculate(
    budget: &Budget,
    resources: &[Resource],
    allow_pending: bool,
) -> Result<BudgetPreview, String> {
    let resource_index = resource_index(resources)?;
    let validation = if allow_pending {
        BudgetValidation::AllowPendingInDraft
    } else {
        BudgetValidation::RequireComplete
    };
    let inputs = validate_budget(budget, &resource_index, validation)?;
    let roots: HashSet<_> = budget
        .sub_budgets
        .iter()
        .flat_map(|sub_budget| &sub_budget.nodes)
        .filter_map(|node| node.analysis_id.as_deref())
        .collect();
    let linked_analyses = crate::analysis_graph::reachable(&budget.analyses, roots.into_iter());
    let mut calculated = HashMap::new();
    let mut children = HashMap::new();
    let mut unit_prices = HashMap::with_capacity(budget.analyses.len());
    let mut issues: Vec<_> = budget
        .sub_budgets
        .iter()
        .flat_map(|sub| &sub.nodes)
        .filter(|node| node.has_pending_quantity())
        .map(|node| BudgetIssue {
            analysis_id: node.analysis_id.clone().unwrap_or_default(),
            component_id: None,
            node_id: Some(node.id.clone()),
            kind: BudgetIssueKind::Quantity,
            quantity: None,
        })
        .collect();
    for position in crate::analysis_graph::order(&budget.analyses)? {
        let analysis = &budget.analyses[position];
        let is_linked = linked_analyses.contains(analysis.id.as_str());
        if !is_linked && has_pending_inputs(analysis, &inputs.prices, &children) {
            continue;
        }
        if allow_pending && is_linked {
            issues.extend(empty_analysis_issue(analysis));
        }
        let result = calculate_analysis(
            analysis,
            inputs.workday,
            resources,
            &resource_index,
            &inputs.prices,
            &children,
            allow_pending && is_linked,
        )?;
        unit_prices.insert(analysis.id.as_str(), result.unit_price);
        children.insert(
            analysis.id.as_str(),
            (
                result.unit_price,
                !result.issues.is_empty() || analysis.components.is_empty(),
            ),
        );
        calculated.insert(analysis.id.as_str(), result.totals);
        issues.extend(result.issues);
    }
    let analyses = budget
        .analyses
        .iter()
        .filter_map(|a| calculated.remove(a.id.as_str()))
        .collect();

    let mut nodes = Vec::new();
    let mut direct_cost = Decimal::ZERO;
    for (sub_budget, layout) in budget.sub_budgets.iter().zip(&inputs.layouts) {
        let (totals, subtotal) = calculate_nodes(&sub_budget.nodes, layout, &unit_prices)?;
        direct_cost = add(direct_cost, subtotal, "Costo directo")?;
        nodes.extend(totals);
    }

    let overhead = percent(direct_cost, inputs.overhead_rate, "Gastos generales")?;
    let profit = percent(direct_cost, inputs.profit_rate, "Utilidad")?;
    let additions = add(overhead, profit, "Subtotal")?;
    let subtotal = add(direct_cost, additions, "Subtotal")?;
    let tax = if budget.direct_administration {
        Decimal::ZERO
    } else {
        percent(subtotal, inputs.tax_rate, "Impuesto")?
    };
    let total = add(subtotal, tax, "Total")?;

    Ok(BudgetPreview {
        totals: BudgetTotals {
            nodes,
            analyses,
            direct_cost: money(direct_cost),
            overhead: money(overhead),
            profit: money(profit),
            subtotal: money(subtotal),
            tax: money(tax),
            total: money(total),
        },
        issues,
    })
}

#[derive(Default)]
struct ItemAmounts {
    quantity: Decimal,
    unit_price: Decimal,
    partial: Decimal,
}

fn calculate_nodes(
    nodes: &[Node],
    layout: &Hierarchy,
    unit_prices: &HashMap<&str, Decimal>,
) -> Result<(Vec<NodeTotals>, Decimal), String> {
    let mut amounts = nodes
        .iter()
        .map(|node| calculate_item(node, unit_prices))
        .collect::<Result<Vec<_>, _>>()?;
    let mut direct_cost = Decimal::ZERO;
    for &position in &layout.leaf_first {
        let partial = amounts[position].partial;
        if let Some(parent) = layout.parents[position] {
            amounts[parent].partial = add(amounts[parent].partial, partial, "Subtotal del título")?;
        } else {
            direct_cost = add(direct_cost, partial, "Costo directo")?;
        }
    }
    let totals = nodes
        .iter()
        .zip(amounts)
        .map(|(node, amounts)| NodeTotals {
            id: node.id.clone(),
            quantity: if node.has_pending_quantity() {
                String::new()
            } else {
                amounts.quantity.normalize().to_string()
            },
            unit_price: money(amounts.unit_price),
            partial: money(amounts.partial),
        })
        .collect();
    Ok((totals, direct_cost))
}

fn calculate_item(
    node: &Node,
    unit_prices: &HashMap<&str, Decimal>,
) -> Result<ItemAmounts, String> {
    if node.kind == NodeKind::Title {
        return Ok(ItemAmounts::default());
    }
    let field = format!("Partida «{}»", node.code);
    let quantity = if node.has_pending_quantity() {
        Decimal::ZERO
    } else if node.measurements.is_empty() {
        parse(&node.quantity, QUANTITY_SCALE, &field)?
    } else {
        node.measurements
            .iter()
            .try_fold(Decimal::ZERO, |total, line| {
                add(total, calculate_measurement(line, &field)?, &field)
            })?
    };
    let unit_price = node
        .analysis_id
        .as_deref()
        .map_or(Decimal::ZERO, |id| unit_prices[id]);
    let partial = rounded_money(multiply(quantity, unit_price, &field)?);
    Ok(ItemAmounts {
        quantity,
        unit_price,
        partial,
    })
}

fn calculate_measurement(line: &Measurement, field: &str) -> Result<Decimal, String> {
    let field = format!("{field}, metrado «{}»", line.name);
    let count = parse(&line.count, QUANTITY_SCALE, &field)?;
    let length = parse(&line.length, QUANTITY_SCALE, &field)?;
    let base = multiply(count, length, &field)?;

    let factors = match line.kind {
        MeasurementKind::Normal => [line.width.as_deref(), line.height.as_deref()],
        MeasurementKind::Steel => [line.weight_per_meter.as_deref(), None],
    };
    factors
        .into_iter()
        .flatten()
        .try_fold(base, |quantity, factor| {
            multiply(quantity, parse(factor, QUANTITY_SCALE, &field)?, &field)
        })
}
