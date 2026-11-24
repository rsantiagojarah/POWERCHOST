use powerchost_domain::{consolidate_resources, Budget, BudgetTotals, NodeKind, Resource};
use rust_xlsxwriter::{Format, Worksheet, XlsxError};
use std::collections::HashMap;

pub(crate) fn excel_error(error: XlsxError) -> String {
    format!("No se pudo escribir el reporte: {error}")
}

pub(crate) fn number(
    sheet: &mut Worksheet,
    row: u32,
    col: u16,
    value: &str,
    format: &Format,
) -> Result<(), String> {
    let value: f64 = value
        .parse()
        .map_err(|_| format!("Valor inválido en el reporte: {value}"))?;
    sheet
        .write_number_with_format(row, col, value, format)
        .map_err(excel_error)?;
    Ok(())
}

pub(crate) fn header(
    sheet: &mut Worksheet,
    name: &str,
    labels: &[&str],
    widths: &[u16],
) -> Result<(), String> {
    let format = Format::new()
        .set_bold()
        .set_background_color("#1D232C")
        .set_font_color("#FFFFFF");
    sheet.set_name(name).map_err(excel_error)?;
    for (col, (label, width)) in labels.iter().zip(widths).enumerate() {
        sheet
            .write_string_with_format(0, col as u16, *label, &format)
            .map_err(excel_error)?;
        sheet
            .set_column_width(col as u16, *width)
            .map_err(excel_error)?;
    }
    sheet.set_freeze_panes(1, 0).map_err(excel_error)?;
    Ok(())
}

pub(crate) fn text(sheet: &mut Worksheet, row: u32, col: u16, value: &str) -> Result<(), String> {
    sheet.write_string(row, col, value).map_err(excel_error)?;
    Ok(())
}

pub fn budget_sheet(
    sheet: &mut Worksheet,
    budget: &Budget,
    totals: &BudgetTotals,
) -> Result<(), String> {
    let currency = format!("Parcial ({})", budget.currency);
    header(
        sheet,
        "Presupuesto",
        &[
            "Ítem",
            "Descripción",
            "Und.",
            "Metrado",
            "P. unitario",
            &currency,
        ],
        &[16, 62, 12, 16, 17, 17],
    )?;
    let money = Format::new().set_num_format("#,##0.00");
    let quantity = Format::new().set_num_format("#,##0.######");
    let bold = Format::new().set_bold();
    let node_totals: HashMap<_, _> = totals
        .nodes
        .iter()
        .map(|item| (item.id.as_str(), item))
        .collect();
    let mut row = 1;
    text(sheet, row, 1, &budget.name)?;
    row += 1;
    for section in &budget.sub_budgets {
        sheet
            .write_string_with_format(row, 1, &section.name, &bold)
            .map_err(excel_error)?;
        row += 1;
        for node in &section.nodes {
            let calculated = node_totals
                .get(node.id.as_str())
                .ok_or("Falta el cálculo de una partida.")?;
            text(sheet, row, 0, &node.code)?;
            text(sheet, row, 1, &node.name)?;
            if node.kind == NodeKind::Item {
                text(sheet, row, 2, &node.unit)?;
                number(sheet, row, 3, &calculated.quantity, &quantity)?;
                number(sheet, row, 4, &calculated.unit_price, &money)?;
            }
            number(sheet, row, 5, &calculated.partial, &money)?;
            row += 1;
        }
    }
    for (label, value) in [
        ("Costo directo", &totals.direct_cost),
        ("Gastos generales", &totals.overhead),
        ("Utilidad", &totals.profit),
        ("Subtotal", &totals.subtotal),
        ("Impuesto", &totals.tax),
        ("Presupuesto total", &totals.total),
    ] {
        sheet
            .write_string_with_format(row, 1, label, &bold)
            .map_err(excel_error)?;
        number(sheet, row, 5, value, &money)?;
        row += 1;
    }
    Ok(())
}

pub fn analyses_sheet(
    sheet: &mut Worksheet,
    budget: &Budget,
    resources: &[Resource],
    totals: &BudgetTotals,
) -> Result<(), String> {
    header(
        sheet,
        "Análisis unitarios",
        &["Análisis", "Insumo", "Und.", "Aporte", "Precio", "Parcial"],
        &[36, 48, 12, 16, 17, 17],
    )?;
    let money = Format::new().set_num_format("#,##0.00");
    let quantity = Format::new().set_num_format("#,##0.######");
    let analysis_totals: HashMap<_, _> = totals
        .analyses
        .iter()
        .map(|analysis| (analysis.id.as_str(), analysis))
        .collect();
    let resources: HashMap<_, _> = resources
        .iter()
        .map(|resource| (resource.id.as_str(), resource))
        .collect();
    let mut row = 1;
    for analysis in &budget.analyses {
        let Some(calculated) = analysis_totals.get(analysis.id.as_str()) else {
            continue;
        };
        text(sheet, row, 0, &analysis.name)?;
        text(sheet, row, 2, &analysis.unit)?;
        number(sheet, row, 5, &calculated.unit_price, &money)?;
        row += 1;
        let components: HashMap<_, _> = calculated
            .components
            .iter()
            .map(|component| (component.id.as_str(), component))
            .collect();
        for component in &analysis.components {
            let resource = resources
                .get(component.resource_id.as_str())
                .ok_or("Falta un insumo del análisis.")?;
            let value = components
                .get(component.id.as_str())
                .ok_or("Falta el cálculo de un insumo.")?;
            text(sheet, row, 1, &resource.name)?;
            text(sheet, row, 2, &resource.unit)?;
            number(sheet, row, 3, &value.quantity, &quantity)?;
            number(sheet, row, 4, &value.unit_price, &money)?;
            number(sheet, row, 5, &value.partial, &money)?;
            row += 1;
        }
    }
    Ok(())
}

pub fn resources_sheet(
    sheet: &mut Worksheet,
    budget: &Budget,
    resources: &[Resource],
    totals: &BudgetTotals,
) -> Result<(), String> {
    header(
        sheet,
        "Insumos",
        &[
            "Código",
            "Insumo",
            "Und.",
            "IU",
            "Cantidad",
            "Precio de revisión",
            "Importe",
        ],
        &[16, 48, 12, 10, 17, 18, 17],
    )?;
    let money = Format::new().set_num_format("#,##0.00");
    let quantity = Format::new().set_num_format("#,##0.######");
    let prices: HashMap<_, _> = budget
        .prices
        .iter()
        .map(|price| (price.resource_id.as_str(), price.amount.as_str()))
        .collect();
    let usages = consolidate_resources(budget, totals)?;
    let usages: HashMap<_, _> = usages
        .iter()
        .map(|item| (item.resource_id.as_str(), item))
        .collect();
    let mut row = 1;
    for resource in resources {
        let Some(usage) = usages.get(resource.id.as_str()) else {
            continue;
        };
        text(sheet, row, 0, &resource.code)?;
        text(sheet, row, 1, &resource.name)?;
        text(sheet, row, 2, &resource.unit)?;
        text(
            sheet,
            row,
            3,
            resource.unified_index.as_deref().unwrap_or(""),
        )?;
        number(sheet, row, 4, &usage.quantity.to_string(), &quantity)?;
        if let Some(price) = prices.get(resource.id.as_str()) {
            number(sheet, row, 5, price, &money)?;
        }
        number(sheet, row, 6, &usage.amount.to_string(), &money)?;
        row += 1;
    }
    Ok(())
}
