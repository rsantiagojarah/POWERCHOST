use std::collections::HashMap;

use powerchost_domain::{
    BudgetTotals, FooterBreakdown, FooterBreakdownKind, FooterDetailTotals, FooterLineKind,
    FooterLineTotals, FooterScope,
};
use rust_decimal::Decimal;

use super::footer::{
    footer_amounts, footer_label, footer_percent, missing, scoped_lines, scoped_totals,
};
use super::{add, decimal, Context, Sheet};

pub(super) fn expenses(sheet: &mut Sheet, ctx: &Context<'_>) -> Result<(), String> {
    sheet.row(9);
    sheet.row(10);
    sheet.row(11);
    expense_footer(sheet, ctx, None, ctx.totals)?;
    if ctx.budget.footer.scope == FooterScope::PerSubBudget {
        for (index, sub) in ctx.budget.sub_budgets.iter().enumerate() {
            sheet.row(23);
            sheet.row(24);
            sheet
                .row(12)
                .bold('B', format!("{:02} - {}", index + 1, sub.name))
                .span('B', 'K', 90);
            sheet.blank();
            let totals = scoped_totals(ctx, index)?;
            expense_footer(sheet, ctx, Some(index), &totals)?;
        }
    }
    sheet.row(23);
    sheet.row(24);
    sheet.row(25);
    let direct = decimal(&ctx.totals.direct_cost)?;
    let indirect = decimal(&ctx.totals.total)?
        .checked_sub(direct)
        .ok_or("El costo indirecto excede el rango permitido.")?;
    sheet
        .row(26)
        .text('F', "TOTAL COSTO DIRECTO")
        .number('L', direct);
    sheet.row(27);
    sheet
        .row(28)
        .text('F', "TOTAL COSTOS INDIRECTOS")
        .number('L', indirect);
    sheet.row(29);
    sheet.row(30);
    sheet
        .row(31)
        .text('F', "MONTO TOTAL PRESUPUESTO")
        .number('L', &ctx.totals.total);
    Ok(())
}

fn expense_footer(
    sheet: &mut Sheet,
    ctx: &Context<'_>,
    index: Option<usize>,
    totals: &BudgetTotals,
) -> Result<(), String> {
    let amounts = footer_amounts(totals);
    for (position, line) in scoped_lines(ctx, index).iter().enumerate() {
        match line.kind {
            FooterLineKind::Separator => {
                sheet.blank();
            }
            FooterLineKind::ThickSeparator => {
                sheet.row(23);
            }
            _ => {
                if position != 0 {
                    sheet.row(13);
                }
                let calculated = amounts.get(line.id.as_str()).ok_or_else(|| missing(line))?;
                let row = sheet.row(12);
                row.text('B', footer_label(line))
                    .span('B', 'J', 85)
                    .number('L', &calculated.amount);
                if let Some(percent) =
                    footer_percent(line, &calculated.amount, &totals.direct_cost)?
                {
                    row.text('K', percent);
                }
                if line.kind == FooterLineKind::Breakdown
                    && line.variable.eq_ignore_ascii_case("GG")
                {
                    if let Some(detail) = line
                        .breakdown
                        .as_ref()
                        .filter(|detail| !detail.rows.is_empty())
                    {
                        write_detail(sheet, detail, calculated)?;
                    }
                }
            }
        }
    }
    Ok(())
}

fn write_detail(
    sheet: &mut Sheet,
    detail: &FooterBreakdown,
    totals: &FooterLineTotals,
) -> Result<(), String> {
    let values: HashMap<_, _> = totals
        .details
        .iter()
        .map(|row| (row.id.as_str(), row))
        .collect();
    let subtotals = group_totals(detail, &values)?;
    let heading = sheet.detail();
    for (col, label) in [
        ('B', "Código"),
        ('E', "Descripción"),
        ('F', "Und."),
        ('G', "N° pers."),
        ('H', "Tiempo"),
        ('I', "% part."),
        ('J', "Cantidad"),
        ('K', "Precio"),
        ('L', "Parcial"),
    ] {
        heading.bold(col, label);
        heading.wrap(col, if col == 'G' { 5 } else { 12 });
    }
    for (index, row) in detail.rows.iter().enumerate() {
        let entry = sheet.detail();
        entry.style('B', 1).text('B', &row.code).span('B', 'D', 13);
        if let Some(subtotal) = subtotals[index] {
            entry
                .bold('E', &row.description)
                .span('E', 'K', 72)
                .bold_money('L', subtotal);
            continue;
        }
        let value = values
            .get(row.id.as_str())
            .ok_or("Falta el cálculo de un detalle de gastos generales.")?;
        entry
            .style('E', 1)
            .text('E', &row.description)
            .wrap('E', 27)
            .style('F', 1)
            .text('F', &row.unit);
        for (col, value) in [
            ('G', Some(row.people.as_str())),
            ('H', Some(row.time.as_str())),
            ('I', Some(row.participation.as_str())),
            ('J', value.quantity.as_deref()),
            ('K', value.price.as_deref()),
            ('L', value.partial.as_deref()),
        ] {
            if let Some(value) = value.filter(|value| !value.trim().is_empty()) {
                if matches!(col, 'K' | 'L') {
                    entry.money(col, decimal(value)?);
                } else {
                    entry.style(col, 1).number(col, decimal(value)?);
                }
            }
        }
    }
    Ok(())
}

fn group_totals(
    detail: &FooterBreakdown,
    values: &HashMap<&str, &FooterDetailTotals>,
) -> Result<Vec<Option<Decimal>>, String> {
    let mut sum = Decimal::ZERO;
    let mut sums = vec![None; detail.rows.len()];
    for (index, row) in detail.rows.iter().enumerate().rev() {
        if row.kind == FooterBreakdownKind::Title {
            sums[index] = Some(sum);
            sum = Decimal::ZERO;
        } else {
            let partial = values
                .get(row.id.as_str())
                .and_then(|value| value.partial.as_deref())
                .ok_or("Falta el importe de un detalle de gastos generales.")?;
            sum = add(sum, decimal(partial)?)?;
        }
    }
    Ok(sums)
}
