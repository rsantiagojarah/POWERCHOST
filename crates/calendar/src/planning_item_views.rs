use std::collections::HashMap;

use powerchost_domain::{NodeKind, ResourceKind};
use rust_decimal::Decimal;

use crate::amounts::{allocate, cents, money, sum};
use crate::planning::{new_report, node_total, PlanningData};
use crate::planning_hierarchy::ordered_nodes;
use crate::planning_resource_rows::{cost_allocations, resource_headers, resource_row, DETAILS};
use crate::planning_resources::{included, ResourceIndex};
use crate::planning_values::{
    append_progress, append_summary, cumulative_series, decimal, make_row, multiply, physical,
    total, AmountScale,
};
use crate::{Period, PlanningOptions, PlanningReport, PlanningRow};

pub(crate) fn by_item(
    data: &PlanningData<'_>,
    index: &mut ResourceIndex<'_>,
    options: &PlanningOptions,
    hh: bool,
    periods: Vec<Period>,
) -> Result<PlanningReport, String> {
    let mut report = if hh {
        new_report(
            "Calendario de horas hombre",
            "HH",
            &["Metrado", "HH unitario", "HH parcial"],
            periods,
        )
    } else {
        new_report(
            "Calendario mixto de partidas e insumos",
            "",
            DETAILS,
            periods,
        )
    };
    if !hh {
        resource_headers(&mut report);
    }
    let size = report.periods.len();
    let scale = AmountScale::Physical;
    let mut grand_total = vec![0; size];
    for sub in &data.budget.sub_budgets {
        let ordered = ordered_nodes(sub)?;
        let mut parents = HashMap::<&str, Vec<u128>>::new();
        let mut subtotal = vec![0; size];
        let mut rows = Vec::with_capacity(ordered.len());
        for (node, depth) in ordered.into_iter().rev() {
            let (values, row, children) = if node.kind == NodeKind::Item {
                let result = node_total(&data.calculated, node)?;
                let weights = &data.items[node.id.as_str()];
                let parts = index.parts(node, result)?;
                let mut prefix = vec![node.code.as_str(), &node.name, &node.unit, &result.quantity];
                let (unit, partial);
                let mut children = Vec::new();
                let values = if hh {
                    let mut labor = Decimal::ZERO;
                    if options.labor {
                        for part in parts
                            .iter()
                            .filter(|part| part.reference.resource.kind == ResourceKind::Labor)
                        {
                            labor = labor
                                .checked_add(part.unit_quantity)
                                .ok_or("Las horas hombre exceden el rango admitido.")?;
                        }
                    }
                    let amount = physical(multiply(labor, decimal(&result.quantity)?)?)?;
                    unit = scale.format(physical(labor)?);
                    partial = scale.format(amount);
                    prefix.extend([unit.as_str(), partial.as_str()]);
                    allocate(amount, weights)?
                } else {
                    prefix.extend([result.unit_price.as_str(), result.partial.as_str()]);
                    let costs = cost_allocations(&parts, &result.partial, weights)?;
                    for (part, costs) in parts
                        .into_iter()
                        .zip(costs)
                        .filter(|(part, _)| included(part.reference.resource.kind, options))
                    {
                        let quantity = physical(part.quantity)?;
                        let mut child = resource_row(
                            part.reference,
                            depth + 1,
                            quantity,
                            total(&costs)?,
                            &allocate(quantity, weights)?,
                            false,
                        )?;
                        child.valued = costs.into_iter().map(money).collect();
                        children.push(child);
                    }
                    allocate(physical(decimal(&result.quantity)?)?, weights)?
                };
                let mut row = make_row("item", depth, prefix, &values, scale)?;
                if !hh {
                    row.valued = allocate(cents(&result.partial)?, weights)?
                        .into_iter()
                        .map(money)
                        .collect();
                }
                (values, row, children)
            } else {
                let values = parents
                    .remove(node.id.as_str())
                    .unwrap_or_else(|| vec![0; size]);
                let row = group_row("title", depth, &node.code, &node.name, hh, &values)?;
                (values, row, Vec::new())
            };
            if hh {
                let parent = match node.parent_id.as_deref() {
                    Some(id) => parents.entry(id).or_insert_with(|| vec![0; size]),
                    None => &mut subtotal,
                };
                *parent = sum(parent, &values)?;
            }
            rows.push((row, children));
        }
        report
            .rows
            .push(group_row("sub", 0, "", &sub.name, hh, &subtotal)?);
        for (row, children) in rows.into_iter().rev() {
            report.rows.push(row);
            report.rows.extend(children);
        }
        if hh {
            grand_total = sum(&grand_total, &subtotal)?;
        }
    }
    if hh {
        report.rows.push(group_row(
            "total",
            0,
            "",
            "Total horas hombre",
            true,
            &grand_total,
        )?);
        (report.cumulative, report.percent) = cumulative_series(&grand_total, scale)?;
        let cumulative = report.cumulative.clone();
        append_summary(
            &mut report,
            "Horas hombre acumuladas",
            scale.format(total(&grand_total)?),
            cumulative,
        );
        append_progress(&mut report)?;
    }
    Ok(report)
}

fn group_row(
    kind: &str,
    depth: usize,
    code: &str,
    name: &str,
    hh: bool,
    values: &[u128],
) -> Result<PlanningRow, String> {
    if hh {
        let partial = AmountScale::Physical.format(total(values)?);
        return make_row(
            kind,
            depth,
            [code, name, "", "", "", &partial],
            values,
            AmountScale::Physical,
        );
    }
    let mut cells = vec![String::new(); values.len() + 7];
    cells[0] = code.into();
    cells[1] = name.into();
    Ok(PlanningRow {
        kind: kind.into(),
        depth,
        cells,
        ..Default::default()
    })
}
