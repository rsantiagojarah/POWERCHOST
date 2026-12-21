use std::collections::BTreeMap;
use std::path::Path;

use powerchost_formula::{FormulaDefinition, FormulaResult};
use rust_decimal::Decimal;
use rust_xlsxwriter::{Format, Workbook, Worksheet};

use crate::save_xlsx;
use crate::workbook::{excel_error, number, text};

pub struct FormulaReport {
    pub project: String,
    pub client: String,
    pub location: String,
    pub cost_date: String,
    pub budget: String,
    pub currency: String,
    pub code: String,
    pub sub_budgets: Vec<String>,
    pub names: BTreeMap<String, String>,
    pub definition: FormulaDefinition,
    pub result: FormulaResult,
}

impl FormulaReport {
    fn description(&self, index: &str) -> &str {
        self.names
            .get(index)
            .map_or("Sin descripción", String::as_str)
    }
}

pub fn export_formula(report: &FormulaReport, path: &Path) -> Result<(), String> {
    if report.result.monomials.is_empty() || report.result.grouped.is_empty() {
        return Err("Calcula la fórmula antes de exportarla.".into());
    }
    let mut workbook = Workbook::new();
    formula_sheet(workbook.add_worksheet(), report)?;
    grouping_sheet(workbook.add_worksheet(), report)?;
    save_xlsx(&mut workbook, path)
}

fn band() -> Format {
    Format::new()
        .set_bold()
        .set_background_color("#17435B")
        .set_font_color("#FFFFFF")
}

fn heading(
    sheet: &mut Worksheet,
    report: &FormulaReport,
    title: &str,
    columns: [(&str, u16); 7],
) -> Result<u32, String> {
    sheet.set_landscape().set_print_fit_to_pages(1, 0);
    sheet
        .merge_range(0, 0, 0, 6, title, &band().set_font_size(15))
        .map_err(excel_error)?;
    sheet.set_row_height(0, 26).map_err(excel_error)?;
    let label = Format::new().set_bold().set_font_color("#17435B");
    let wrap = Format::new().set_text_wrap();
    let metadata = [
        ("Proyecto", &report.project),
        ("Cliente", &report.client),
        ("Ubicación", &report.location),
        ("Fecha de costo", &report.cost_date),
        ("Presupuesto", &report.budget),
        ("Moneda", &report.currency),
        ("Código", &report.code),
        ("Fórmula", &report.definition.name),
    ];
    let mut row = 1;
    let scope = report
        .sub_budgets
        .iter()
        .map(|name| ("Subpresupuesto", name));
    for (key, value) in metadata.into_iter().chain(scope) {
        sheet
            .write_string_with_format(row, 0, key, &label)
            .map_err(excel_error)?;
        sheet
            .merge_range(row, 1, row, 6, value, &wrap)
            .map_err(excel_error)?;
        if value.chars().count() > 90 {
            sheet.set_row_height(row, 45).map_err(excel_error)?;
        }
        row += 1;
    }
    let header = band();
    for (i, (name, width)) in columns.into_iter().enumerate() {
        let col = i as u16;
        sheet.set_column_width(col, width).map_err(excel_error)?;
        sheet
            .write_string_with_format(row, col, name, &header)
            .map_err(excel_error)?;
    }
    sheet.set_row_height(row, 20).map_err(excel_error)?;
    sheet.set_repeat_rows(row, row).map_err(excel_error)?;
    if row < 16 {
        sheet.set_freeze_panes(row + 1, 0).map_err(excel_error)?;
    }
    Ok(row + 1)
}

fn percentage(sheet: &mut Worksheet, row: u32, col: u16, value: &str) -> Result<(), String> {
    let decimal = Decimal::from_str_exact(value).map_err(|_| "Porcentaje inválido.")?;
    let ratio = decimal / Decimal::ONE_HUNDRED;
    let mask = if col == 2 && sheet.name() == "Fórmula" {
        "0.00%"
    } else {
        "0.000%"
    };
    let style = Format::new().set_num_format(mask);
    number(sheet, row, col, &ratio.to_string(), &style)
}

fn formula_sheet(sheet: &mut Worksheet, report: &FormulaReport) -> Result<(), String> {
    sheet.set_name("Fórmula").map_err(excel_error)?;
    let mut row = heading(
        sheet,
        report,
        "Fórmula polinómica",
        [
            ("Monomio", 20),
            ("Factor", 11),
            ("Porcentaje", 15),
            ("IU", 10),
            ("Descripción", 52),
            ("Incidencia", 15),
            ("Importe", 19),
        ],
    )?;
    let factor = Format::new().set_num_format("0.000").set_bold();
    let amount = Format::new().set_num_format("#,##0.00####");
    let wrap = Format::new().set_text_wrap();
    for mono in &report.result.monomials {
        if mono.indices.is_empty() || mono.indices.len() != mono.shares.len() {
            return Err("Faltan índices o porcentajes de un monomio.".into());
        }
        if !mono.symbol.trim().is_empty() {
            text(sheet, row, 0, &mono.symbol)?;
        }
        number(sheet, row, 1, &mono.coefficient, &factor)?;
        percentage(sheet, row, 5, &mono.percent)?;
        number(sheet, row, 6, &mono.amount, &amount)?;
        for (index, share) in mono.indices.iter().zip(&mono.shares) {
            percentage(sheet, row, 2, share)?;
            text(sheet, row, 3, index)?;
            sheet
                .write_string_with_format(row, 4, report.description(index), &wrap)
                .map_err(excel_error)?;
            row += 1;
        }
    }
    text(sheet, row, 0, "Total de factores")?;
    number(sheet, row, 1, &report.result.total_coefficient, &factor)?;
    let expression = &report.result.expression;
    if report.result.monomials.iter().any(|m| m.symbol.is_empty()) {
        sheet
            .merge_range(
                row + 2,
                0,
                row + 2,
                6,
                "Fórmula incompleta. K omite los monomios sin símbolo.",
                &wrap,
            )
            .map_err(excel_error)?;
    }
    let style = Format::new()
        .set_bold()
        .set_text_wrap()
        .set_background_color("#DCEEF5");
    sheet
        .merge_range(row + 1, 0, row + 1, 6, expression, &style)
        .map_err(excel_error)?;
    let lines = expression.chars().count().div_ceil(100).clamp(1, 20);
    sheet
        .set_row_height(row + 1, (lines * 18 + 8) as u16)
        .map_err(excel_error)?;
    Ok(())
}

fn grouping_sheet(sheet: &mut Worksheet, report: &FormulaReport) -> Result<(), String> {
    sheet.set_name("Agrupamiento").map_err(excel_error)?;
    let mut row = heading(
        sheet,
        report,
        "Agrupamiento preliminar",
        [
            ("IU", 20),
            ("Descripción", 52),
            ("Acumulado", 15),
            ("Porcentaje", 15),
            ("Agrupado en", 15),
            ("Importe propio", 19),
            ("Importe acumulado", 23),
        ],
    )?;
    let raw: BTreeMap<_, _> = report
        .result
        .raw
        .iter()
        .map(|item| (item.index.as_str(), item))
        .collect();
    let groups: BTreeMap<_, _> = report
        .definition
        .groups
        .iter()
        .map(|group| (group.representative.trim(), &group.members))
        .collect();
    let amount = Format::new().set_num_format("#,##0.00####");
    let wrap = Format::new().set_text_wrap();
    let parent = Format::new().set_bold().set_background_color("#DCEEF5");
    let child = Format::new().set_indent(2);
    for group in &report.result.grouped {
        let representative = group.index.as_str();
        let children = groups
            .get(representative)
            .into_iter()
            .flat_map(|members| members.iter());
        for index in std::iter::once(representative).chain(children.map(|item| item.trim())) {
            let item = raw
                .get(index)
                .ok_or_else(|| format!("Falta la incidencia del IU {index}."))?;
            let style = if index == representative {
                percentage(sheet, row, 2, &group.percent)?;
                number(sheet, row, 6, &group.amount, &amount)?;
                &parent
            } else {
                text(sheet, row, 4, representative)?;
                &child
            };
            sheet
                .write_string_with_format(row, 0, index, style)
                .map_err(excel_error)?;
            sheet
                .write_string_with_format(row, 1, report.description(index), &wrap)
                .map_err(excel_error)?;
            percentage(sheet, row, 3, &item.percent)?;
            number(sheet, row, 5, &item.amount, &amount)?;
            row += 1;
        }
    }
    Ok(())
}
