use std::collections::BTreeMap;

use powerchost_domain::{NodeKind, Resource, ResourceKind};

use crate::amounts::{allocate, cents, sum};
use crate::planning::{new_report, node_total, PlanningData};
use crate::planning_item_views::by_item;
use crate::planning_resource_rows::{
    cost_allocations, cost_group, resource_headers, resource_row, DETAILS,
};
use crate::planning_resources::{included, ResourceIndex, ResourceReference};
use crate::planning_values::{physical, total};
use crate::{Period, PlanningOptions, PlanningReport};

pub(crate) fn resource_report(
    data: &PlanningData<'_>,
    resources: &[Resource],
    options: &PlanningOptions,
    kind: &str,
    periods: Vec<Period>,
) -> Result<PlanningReport, String> {
    let mut index = ResourceIndex::new(data.budget, data.totals, resources)?;
    match kind {
        "resources" => consolidated(data, &mut index, options, true, periods),
        "quantities" => consolidated(data, &mut index, options, false, periods),
        "hh" => by_item(data, &mut index, options, true, periods),
        "mixed" => by_item(data, &mut index, options, false, periods),
        _ => Err("Tipo de calendario desconocido.".into()),
    }
}

fn consolidated(
    data: &PlanningData<'_>,
    index: &mut ResourceIndex<'_>,
    options: &PlanningOptions,
    valued: bool,
    periods: Vec<Period>,
) -> Result<PlanningReport, String> {
    let mut report = if valued {
        new_report(
            "Calendario valorizado de insumos",
            &data.budget.currency,
            DETAILS,
            periods,
        )
    } else {
        new_report("Calendario de cantidades de insumos", "", DETAILS, periods)
    };
    resource_headers(&mut report);
    let size = report.periods.len();
    let mut grouped = BTreeMap::new();
    for node in data
        .budget
        .sub_budgets
        .iter()
        .flat_map(|sub| &sub.nodes)
        .filter(|node| node.kind == NodeKind::Item)
    {
        let result = node_total(&data.calculated, node)?;
        let weights = &data.items[node.id.as_str()];
        let parts = index.parts(node, result)?;
        let costs = cost_allocations(&parts, &result.partial, weights)?;
        for (part, costs) in parts.into_iter().zip(costs) {
            let resource = part.reference.resource;
            if !included(resource.kind, options) {
                continue;
            }
            let entry = grouped
                .entry((resource.code.as_str(), resource.id.as_str()))
                .or_insert_with(|| ResourceTotal::new(part.reference, size));
            let quantity = physical(part.quantity)?;
            entry.costs = sum(&entry.costs, &costs)?;
            if !valued {
                entry.quantities = sum(&entry.quantities, &allocate(quantity, weights)?)?;
            }
            entry.quantity = total(&[entry.quantity, quantity])?;
            if part.reference.physical {
                entry.reference = part.reference;
            }
        }
    }
    let mut summary = vec![0; size];
    for (category, name) in CATEGORIES {
        let mut category_costs = vec![0; size];
        let mut rows = Vec::new();
        for entry in grouped
            .values()
            .filter(|entry| entry.reference.resource.kind == category)
        {
            rows.push(resource_row(
                entry.reference,
                1,
                entry.quantity,
                total(&entry.costs)?,
                if valued {
                    &entry.costs
                } else {
                    &entry.quantities
                },
                valued,
            )?);
            category_costs = sum(&category_costs, &entry.costs)?;
        }
        if !rows.is_empty() {
            report.rows.push(cost_group(
                "title",
                name,
                &category_costs,
                total(&category_costs)?,
                valued,
            )?);
            report.rows.extend(rows);
        }
        summary = sum(&summary, &category_costs)?;
    }
    let all = total(&summary)?;
    if options.labor
        && options.material
        && options.equipment
        && all != cents(&data.totals.direct_cost)?
    {
        return Err("El total de insumos no concilia con el costo directo del presupuesto.".into());
    }
    report.rows.push(cost_group(
        "total",
        "Costo de insumos",
        &summary,
        all,
        valued,
    )?);
    Ok(report)
}

const CATEGORIES: [(ResourceKind, &str); 3] = [
    (ResourceKind::Labor, "Mano de Obra"),
    (ResourceKind::Material, "Materiales"),
    (ResourceKind::Equipment, "Equipo"),
];

struct ResourceTotal<'a> {
    reference: ResourceReference<'a>,
    costs: Vec<u128>,
    quantities: Vec<u128>,
    quantity: u128,
}

impl<'a> ResourceTotal<'a> {
    fn new(reference: ResourceReference<'a>, size: usize) -> Self {
        Self {
            reference,
            costs: vec![0; size],
            quantities: vec![0; size],
            quantity: 0,
        }
    }
}
