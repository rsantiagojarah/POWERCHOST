use powerchost_domain::{consolidate_resources, effective_resource_prices};
use rust_decimal::Decimal;

use super::{
    add, decimal, find_resource, group_index, money, resource_index, write_footer, Context,
    FooterLayout, Sheet,
};

pub(in crate::print) fn supplies(
    sheet: &mut Sheet,
    ctx: &Context<'_>,
    index: Option<usize>,
) -> Result<(), String> {
    let extra = usize::from(index.is_some());
    sheet
        .row(10 + extra)
        .text('A', "IU  Código")
        .text('C', "Descripción")
        .text('E', "Unidad")
        .text('F', "Cantidad")
        .text('G', "Precio")
        .text('H', "Parcial");
    let mut scoped_budget;
    let budget = if let Some(index) = index {
        scoped_budget = ctx.budget.clone();
        scoped_budget.sub_budgets = vec![ctx.budget.sub_budgets[index].clone()];
        &scoped_budget
    } else {
        ctx.budget
    };
    let resources = resource_index(ctx.resources);
    let prices = effective_resource_prices(budget)?;
    let mut groups = std::array::from_fn::<_, 3, _>(|_| Vec::new());
    for contribution in consolidate_resources(budget, ctx.totals)? {
        let resource = find_resource(&resources, &contribution.resource_id)?;
        groups[group_index(resource.kind)].push((resource, contribution));
    }
    let mut sum = Decimal::ZERO;
    for (label, mut entries) in ["Mano de Obra", "Materiales", "Equipos"]
        .into_iter()
        .zip(groups)
    {
        if entries.is_empty() {
            continue;
        }
        entries.sort_by_key(|(r, _)| (r.unified_index.as_deref().unwrap_or(""), r.code.as_str()));
        sheet.detail().bold('C', label);
        let mut subtotal = Decimal::ZERO;
        for (resource, contribution) in entries {
            let code = match resource
                .unified_index
                .as_deref()
                .filter(|code| !code.is_empty())
            {
                Some(index) if !resource.code.starts_with(&format!("{index} ")) => {
                    format!("{index} {}", resource.code)
                }
                _ => resource.code.clone(),
            };
            let partial = match &contribution.rounded_amount {
                Some(amount) => decimal(amount)?,
                None => money(contribution.amount),
            };
            let row = sheet.detail();
            row.style('A', 1)
                .text('A', code)
                .span('A', 'B', 13)
                .style('C', 1)
                .text('C', &resource.name)
                .span('C', 'D', 43)
                .style('E', 1)
                .text('E', &resource.unit)
                .style('F', 1)
                .number('F', contribution.quantity)
                .money('H', partial);
            if let Some(price) = prices.get(resource.id.as_str()) {
                row.money('G', price);
            }
            subtotal = add(subtotal, partial)?;
        }
        sheet
            .detail()
            .bold('C', format!("Subtotal de {}", label.to_lowercase()))
            .bold_money('H', subtotal);
        sum = add(sum, subtotal)?;
    }
    sheet.row(11 + extra);
    sheet
        .row(12 + extra)
        .bold('C', "TOTAL DE INSUMOS")
        .number('H', sum);
    sheet.row(13 + extra);
    sheet.row(14 + extra);
    write_footer(
        sheet,
        ctx,
        index,
        FooterLayout {
            first: 15 + extra,
            words: 22 + extra,
            label: 'B',
            percent: 'G',
            amount: 'H',
            last: 'H',
            separator: 13 + extra,
        },
    )
}
