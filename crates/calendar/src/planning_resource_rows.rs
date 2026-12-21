use crate::amounts::{allocate, cents, money};
use crate::planning_resources::{ResourcePart, ResourceReference};
use crate::planning_values::{make_row, physical, AmountScale};
use crate::{PlanningReport, PlanningRow};

pub(crate) const DETAILS: &[&str] = &["Cantidad", "Precio", "Parcial"];

pub(crate) fn resource_headers(report: &mut PlanningReport) {
    report.columns[0] = "Código".into();
    report.columns[2] = "Unidad".into();
}

pub(crate) fn cost_allocations(
    parts: &[ResourcePart<'_>],
    partial: &str,
    weights: &[u128],
) -> Result<Vec<Vec<u128>>, String> {
    let amount_weights = parts
        .iter()
        .map(|part| physical(part.unit_amount))
        .collect::<Result<Vec<_>, _>>()?;
    let cost = cents(partial)?;
    let mut dated_cost = allocate(cost, weights)?;
    allocate(cost, &amount_weights)?
        .into_iter()
        .map(|resource_cents| {
            // Reparte sobre el saldo de cada corte para conciliar ambos márgenes.
            let amounts = allocate(resource_cents, &dated_cost)?;
            for (balance, amount) in dated_cost.iter_mut().zip(&amounts) {
                *balance -= amount;
            }
            Ok(amounts)
        })
        .collect()
}

pub(crate) fn resource_row(
    reference: ResourceReference<'_>,
    depth: usize,
    quantity: u128,
    cost: u128,
    amounts: &[u128],
    valued: bool,
) -> Result<PlanningRow, String> {
    let resource = reference.resource;
    let quantity = if reference.physical {
        AmountScale::Physical.format(quantity)
    } else {
        String::new()
    };
    let price = reference
        .price
        .filter(|value| !value.is_empty())
        .map(cents)
        .transpose()?
        .map(money)
        .unwrap_or_default();
    let partial = money(cost);
    let mut row = make_row(
        "resource",
        depth,
        [
            &resource.code,
            &resource.name,
            &resource.unit,
            &quantity,
            &price,
            &partial,
        ]
        .map(String::as_str),
        amounts,
        if valued {
            AmountScale::Money
        } else {
            AmountScale::Physical
        },
    )?;
    if !valued && !reference.physical {
        row.cells[6..].iter_mut().for_each(String::clear);
    }
    Ok(row)
}

pub(crate) fn cost_group(
    kind: &str,
    name: &str,
    costs: &[u128],
    cost: u128,
    valued: bool,
) -> Result<PlanningRow, String> {
    let mut row = make_row(
        kind,
        0,
        ["", name, "", "", "", &money(cost)],
        costs,
        AmountScale::Money,
    )?;
    if !valued {
        row.cells[6..].iter_mut().for_each(String::clear);
    }
    Ok(row)
}
