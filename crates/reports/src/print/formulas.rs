use super::{Context, FormulaDefinition, Sheet};
use powerchost_formula::{preview_formula, FormulaResult};
use rust_decimal::Decimal;
use std::collections::HashMap;

type Names<'a> = HashMap<&'a str, &'a str>;

fn ratio(s: &str) -> Result<Decimal, String> {
    Decimal::from_str_exact(s)
        .map(|n| n / Decimal::ONE_HUNDRED)
        .map_err(|_| "Porcentaje inválido.".into())
}

pub(super) fn render(
    sheet: &mut Sheet,
    ctx: &Context,
    def: &FormulaDefinition,
    group: bool,
) -> Result<(), String> {
    let result = preview_formula(ctx.budget, ctx.resources, def)?;
    let names = ctx
        .catalogs
        .unified_indices
        .iter()
        .map(|iu| (iu.code.as_str(), iu.name.as_str()))
        .collect();
    let (number, title, start) = if group {
        ('D', 'E', 14)
    } else {
        ('C', 'D', 16)
    };
    if !group {
        sheet.blank();
    }
    sheet
        .row(if group { 11 } else { 12 })
        .text('A', "Formula ")
        .text('C', &def.name)
        .span('C', 'H', 88);
    sheet.blank();
    sheet
        .row(start - if group { 1 } else { 2 })
        .text('C', "Se aplica a los siguientes Sub Presupuestos");
    if !group {
        sheet.blank();
    }
    for (i, sub) in ctx.budget.sub_budgets.iter().enumerate() {
        if def.sub_budget_ids.is_empty() || def.sub_budget_ids.contains(&sub.id) {
            sheet
                .row(start)
                .text(number, format!("{:02}  ", i + 1))
                .text(title, &sub.name)
                .span(title, 'H', 65);
        }
    }
    sheet.blank();
    if group {
        grouping(sheet, def, &result, &names)
    } else {
        polynomial(sheet, &result, &names)
    }
}

fn grouping(
    s: &mut Sheet,
    def: &FormulaDefinition,
    result: &FormulaResult,
    names: &Names,
) -> Result<(), String> {
    s.row(16).text('A', "Agrupamiento");
    s.row(17);
    s.row(18)
        .text('A', "             Indice")
        .text('C', "Descripcion")
        .text('F', "Acumulado %")
        .text('G', "Porcentaje %");
    let raw: HashMap<_, _> = result
        .raw
        .iter()
        .map(|r| (r.index.as_str(), r.percent.as_str()))
        .collect();
    for (i, g) in result.grouped.iter().enumerate() {
        let index = g.index.as_str();
        let inc = raw.get(index).ok_or("Falta el índice representante.")?;
        s.row(19)
            .text('A', index)
            .text('C', names.get(index).unwrap_or(&"Sin descripción"))
            .span('C', 'E', 58)
            .number('F', ratio(&g.percent)?)
            .number('G', ratio(inc)?);
        if let Some(group) = def.groups.iter().find(|v| v.representative.trim() == index) {
            for (j, id) in group.members.iter().enumerate() {
                let end = i + 1 == result.grouped.len() && j + 1 == group.members.len();
                let child = id.trim();
                let percent = raw.get(child).ok_or("Falta un índice agrupado.")?;
                s.row(if end { 22 } else { 20 })
                    .text('B', format!(" + {child}"))
                    .text('C', "→")
                    .text('D', names.get(child).unwrap_or(&"Sin descripción"))
                    .span('D', 'F', 53)
                    .number('G', ratio(percent)?);
            }
        }
    }
    Ok(())
}

fn polynomial(s: &mut Sheet, result: &FormulaResult, names: &Names) -> Result<(), String> {
    s.row(18).text('A', "Detalle");
    s.row(19);
    s.row(20)
        .text('B', "Monomio")
        .text('C', "Factor")
        .text('D', "Porcentaje %")
        .text('E', "IU")
        .text('F', "Descripcion Indice Unificado");
    for (i, m) in result.monomials.iter().enumerate() {
        for (j, (index, share)) in m.indices.iter().zip(&m.shares).enumerate() {
            let end = i + 1 == result.monomials.len() && j + 1 == m.indices.len();
            let row = s.row(if end { 22 } else { 21 });
            if j == 0 {
                row.text('B', &m.symbol).number('C', &m.coefficient);
            }
            row.number('D', ratio(share)?);
            if let Ok(n) = index.parse::<u16>() {
                row.number('E', n);
            } else {
                row.text('E', index);
            }
            row.text('F', names.get(index.as_str()).unwrap_or(&"Sin descripción"))
                .span('F', 'H', 50);
        }
    }
    s.blank();
    s.blank();
    s.row(25).text('B', &result.expression).span('B', 'H', 69);
    if result.monomials.iter().any(|m| m.symbol.is_empty()) {
        s.row(0)
            .text('B', "Fórmula incompleta. K omite los monomios sin símbolo.");
    }
    Ok(())
}
