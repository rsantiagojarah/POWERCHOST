use std::collections::HashMap;

use powerchost_domain::NodeKind;

use super::{costs, Context, Sheet};

mod apu;
mod layout;
#[cfg(test)]
mod tests;

pub(super) fn budget(sheet: &mut Sheet, ctx: &Context<'_>, index: usize) -> Result<(), String> {
    let sub = &ctx.budget.sub_budgets[index];
    let totals: HashMap<_, _> = ctx
        .totals
        .nodes
        .iter()
        .map(|row| (row.id.as_str(), row))
        .collect();
    sheet
        .row(11)
        .text('A', "Item")
        .text('B', "Descripción")
        .text('D', "Unidad")
        .text('E', "Metrado")
        .text('F', "Precio")
        .text('G', "Parcial")
        .text('H', "Subtotal")
        .text('I', "Total");
    sheet.row(12);

    for (node, depth) in layout::ordered_nodes(&sub.nodes) {
        let totals = totals
            .get(node.id.as_str())
            .ok_or_else(|| format!("Falta el cálculo de la partida «{}».", node.code))?;
        // El modelo fija el alto y reduce la letra en vez de dividir una partida.
        match (node.kind, depth) {
            (NodeKind::Title, 0) => {
                sheet
                    .row(13)
                    .single_line('A', 'A', &node.code)
                    .single_line('B', 'H', &node.name)
                    .number('I', &totals.partial);
            }
            (NodeKind::Title, _) => {
                let model = if depth == 1 { 14 } else { 46 };
                sheet
                    .row(model)
                    .single_line('A', 'A', &node.code)
                    .single_line('B', 'G', &node.name)
                    .number('H', &totals.partial);
            }
            (NodeKind::Item, _) => {
                let model = match depth {
                    0 | 1 => 214,
                    2 => 15,
                    _ => 47,
                };
                sheet
                    .row(model)
                    .single_line('A', 'A', &node.code)
                    .single_line('B', 'C', &node.name)
                    .single_line('D', 'D', &node.unit)
                    .number('E', &totals.quantity)
                    .number('F', &totals.unit_price)
                    .number('G', &totals.partial);
            }
        }
    }
    sheet.row(234);
    sheet.row(235);
    costs::footer(sheet, ctx, Some(index))
}

pub(super) fn analyses(sheet: &mut Sheet, ctx: &Context<'_>, index: usize) -> Result<(), String> {
    apu::fill(sheet, ctx, &ctx.budget.sub_budgets[index].nodes)
}
