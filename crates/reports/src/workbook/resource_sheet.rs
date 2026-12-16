use super::{header, number, text};
use powerchost_domain::{
    consolidate_resources, effective_resource_prices, Budget, BudgetTotals, Resource,
};
use rust_xlsxwriter::{Format, Worksheet};
use std::collections::HashMap;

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
    let prices = effective_resource_prices(budget)?;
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
            number(sheet, row, 5, &price.to_string(), &money)?;
        }
        number(
            sheet,
            row,
            6,
            usage
                .rounded_amount
                .as_deref()
                .unwrap_or(&usage.amount.to_string()),
            &money,
        )?;
        row += 1;
    }
    if budget.analyses.iter().any(|analysis| {
        analysis
            .components
            .iter()
            .any(|component| component.sub_analysis_id.is_some())
    }) {
        text(
            sheet,
            row + 1,
            0,
            "El desagregado puede diferir del presupuesto por el redondeo de subpartidas.",
        )?;
    }
    Ok(())
}
