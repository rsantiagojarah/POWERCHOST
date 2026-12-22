use std::collections::HashMap;

use powerchost_domain::{consolidate_resources, Resource, ResourceKind};
use rust_decimal::{Decimal, RoundingStrategy};

use super::{Context, Sheet};

mod breakdown;
mod footer;
mod supplies;
pub(super) use supplies::supplies;

fn group_index(kind: ResourceKind) -> usize {
    match kind {
        ResourceKind::Labor => 0,
        ResourceKind::Material => 1,
        ResourceKind::Equipment => 2,
    }
}

use footer::{write_footer, FooterLayout};

pub(super) fn expenses(sheet: &mut Sheet, ctx: &Context<'_>) -> Result<(), String> {
    breakdown::expenses(sheet, ctx)
}

#[cfg(test)]
#[path = "costs/tests.rs"]
mod tests;

pub(super) fn summary(sheet: &mut Sheet, ctx: &Context<'_>) -> Result<(), String> {
    sheet
        .row(19)
        .text('A', "Item")
        .text('C', "Descripción Sub presupuesto")
        .text('G', "Costo Directo");
    sheet.row(20);
    let by_id = ctx
        .totals
        .nodes
        .iter()
        .map(|row| (row.id.as_str(), row))
        .collect::<HashMap<_, _>>();
    for (index, sub) in ctx.budget.sub_budgets.iter().enumerate() {
        let subtotal = sub
            .nodes
            .iter()
            .filter(|node| node.parent_id.is_none())
            .try_fold(Decimal::ZERO, |sum, node| {
                let value = by_id
                    .get(node.id.as_str())
                    .ok_or("Falta el cálculo del costo directo.")?;
                add(sum, decimal(&value.partial)?)
            })?;
        sheet
            .row(21)
            .text('A', format!("{:02}", index + 1))
            .text('C', &sub.name)
            .span('C', 'F', 43)
            .number('G', subtotal);
    }
    sheet.row(22);
    sheet.row(23);
    sheet
        .row(24)
        .text('D', "SUB TOTAL COSTO DIRECTO")
        .number('G', &ctx.totals.direct_cost);
    sheet.row(25);
    sheet.row(26);
    let mut groups = [Decimal::ZERO; 3];
    let resources = resource_index(ctx.resources);
    for supply in consolidate_resources(ctx.budget, ctx.totals)? {
        let resource = find_resource(&resources, &supply.resource_id)?;
        let group = group_index(resource.kind);
        groups[group] = add(groups[group], supply.amount)?;
    }
    for (index, (name, value)) in ["Mano de Obra", "Materiales", "Equipo"]
        .into_iter()
        .zip(groups)
        .enumerate()
    {
        sheet
            .row(27 + index)
            .text('E', name)
            .number('G', money(value));
    }
    sheet.row(30);
    write_footer(
        sheet,
        ctx,
        None,
        FooterLayout {
            first: 31,
            words: 38,
            label: 'D',
            percent: 'F',
            amount: 'G',
            last: 'H',
            separator: 22,
        },
    )
}

pub(super) fn footer(
    sheet: &mut Sheet,
    ctx: &Context<'_>,
    index: Option<usize>,
) -> Result<(), String> {
    write_footer(
        sheet,
        ctx,
        index,
        FooterLayout {
            first: 236,
            words: 243,
            label: 'B',
            percent: 'H',
            amount: 'I',
            last: 'I',
            separator: 234,
        },
    )
}

fn money(amount: Decimal) -> Decimal {
    amount.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero)
}

fn decimal(value: &str) -> Result<Decimal, String> {
    value
        .parse()
        .map_err(|_| format!("Importe inválido en el reporte: {value}."))
}

fn add(left: Decimal, right: Decimal) -> Result<Decimal, String> {
    left.checked_add(right)
        .ok_or_else(|| "La suma de importes excede el rango permitido.".into())
}

fn resource_index(resources: &[Resource]) -> HashMap<&str, &Resource> {
    resources
        .iter()
        .map(|resource| (resource.id.as_str(), resource))
        .collect()
}

fn find_resource<'a>(
    index: &HashMap<&str, &'a Resource>,
    id: &str,
) -> Result<&'a Resource, String> {
    index
        .get(id)
        .copied()
        .ok_or_else(|| format!("No existe el insumo «{id}»."))
}
