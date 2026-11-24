use std::path::Path;

use powerchost_calendar::{Calendar, CalendarItem, CalendarTotal};
use rust_xlsxwriter::{Format, Workbook, Worksheet};

use crate::save_xlsx;
use crate::workbook::{excel_error, number, text};

const FIRST_PERIOD_COLUMN: u16 = 6;
const LABEL_ROW: u32 = 4;
const RANGE_ROW: u32 = 5;
const FIRST_ITEM_ROW: u32 = 6;
const XLSX_COLUMN_LIMIT: usize = 16_384;
const XLSX_ROW_LIMIT: usize = 1_048_576;

pub fn export_calendar(
    calendar: &Calendar,
    budget_name: &str,
    currency: &str,
    path: &Path,
) -> Result<(), String> {
    validate_dimensions(calendar)?;
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    write_heading(sheet, calendar, budget_name, currency)?;
    write_values(sheet, calendar)?;
    save_xlsx(&mut workbook, path)
}

fn validate_dimensions(calendar: &Calendar) -> Result<(), String> {
    let period_count = calendar.periods.len();
    if period_count == 0 {
        return Err("El calendario no contiene periodos para exportar.".into());
    }
    let row_count = calendar.rows.len().saturating_add(calendar.summary.len());
    if period_count > XLSX_COLUMN_LIMIT - usize::from(FIRST_PERIOD_COLUMN)
        || row_count > XLSX_ROW_LIMIT - FIRST_ITEM_ROW as usize - 1
    {
        return Err("El calendario supera el tamaño admitido por una hoja de Excel.".into());
    }
    let assigned = calendar.rows.iter().map(|item| item.values.len());
    let totals = calendar.summary.iter().map(|total| total.values.len());
    if assigned.chain(totals).any(|count| count != period_count) {
        return Err(
            "Hay partidas o totales que no coinciden con los periodos del calendario.".into(),
        );
    }
    Ok(())
}

fn write_heading(
    sheet: &mut Worksheet,
    calendar: &Calendar,
    budget_name: &str,
    currency: &str,
) -> Result<(), String> {
    let title_style = Format::new().set_bold().set_font_size(16);
    sheet
        .set_name("Calendario valorizado")
        .map_err(excel_error)?;
    sheet
        .merge_range(
            0,
            0,
            0,
            5,
            "Calendario valorizado de avance de obra",
            &title_style,
        )
        .map_err(excel_error)?;
    text(sheet, 1, 0, "Presupuesto")?;
    text(sheet, 1, 1, budget_name)?;
    text(sheet, 2, 0, "Moneda")?;
    text(sheet, 2, 1, currency)?;

    let heading = Format::new()
        .set_bold()
        .set_background_color("#1D232C")
        .set_font_color("#FFFFFF");
    let labels = [
        "Ítem",
        "Descripción",
        "Und.",
        "Metrado",
        "P. unitario",
        "Parcial",
    ];
    let widths = [16, 58, 11, 16, 17, 17];
    for (column, (label, width)) in labels.into_iter().zip(widths).enumerate() {
        let column = column as u16;
        sheet
            .merge_range(LABEL_ROW, column, RANGE_ROW, column, label, &heading)
            .map_err(excel_error)?;
        sheet.set_column_width(column, width).map_err(excel_error)?;
    }

    for (index, period) in calendar.periods.iter().enumerate() {
        let column = FIRST_PERIOD_COLUMN + index as u16;
        let label = format!("Periodo {} · {} días", index + 1, period.days);
        sheet
            .write_string_with_format(LABEL_ROW, column, label, &heading)
            .map_err(excel_error)?;
        let range = format!(
            "{} al {}",
            period.start.format("%d/%m/%Y"),
            period.finish.format("%d/%m/%Y")
        );
        sheet
            .write_string_with_format(RANGE_ROW, column, range, &heading)
            .map_err(excel_error)?;
        sheet.set_column_width(column, 27).map_err(excel_error)?;
    }
    sheet
        .set_freeze_panes(FIRST_ITEM_ROW, 2)
        .map_err(excel_error)?;
    Ok(())
}

fn write_values(sheet: &mut Worksheet, calendar: &Calendar) -> Result<(), String> {
    let money = Format::new().set_num_format("#,##0.00");
    let quantity = Format::new().set_num_format("#,##0.######");
    let totals = Format::new().set_bold().set_num_format("#,##0.00");
    let mut row = FIRST_ITEM_ROW;
    for item in &calendar.rows {
        write_item(sheet, row, item, &quantity, &money)?;
        row += 1;
    }
    row += 1;
    for item in &calendar.summary {
        write_total(sheet, row, item, &totals)?;
        row += 1;
    }
    Ok(())
}

fn write_item(
    sheet: &mut Worksheet,
    row: u32,
    item: &CalendarItem,
    quantity: &Format,
    money: &Format,
) -> Result<(), String> {
    text(sheet, row, 0, &item.code)?;
    text(sheet, row, 1, &item.name)?;
    text(sheet, row, 2, &item.unit)?;
    number(sheet, row, 3, &item.quantity, quantity)?;
    number(sheet, row, 4, &item.unit_price, money)?;
    number(sheet, row, 5, &item.partial, money)?;
    write_periods(sheet, row, &item.values, money)
}

fn write_total(
    sheet: &mut Worksheet,
    row: u32,
    item: &CalendarTotal,
    style: &Format,
) -> Result<(), String> {
    sheet
        .write_string_with_format(row, 1, item.label, style)
        .map_err(excel_error)?;
    number(sheet, row, 5, &item.total, style)?;
    write_periods(sheet, row, &item.values, style)
}

fn write_periods(
    sheet: &mut Worksheet,
    row: u32,
    values: &[String],
    style: &Format,
) -> Result<(), String> {
    for (period, value) in values.iter().enumerate() {
        number(
            sheet,
            row,
            FIRST_PERIOD_COLUMN + period as u16,
            value,
            style,
        )?;
    }
    Ok(())
}
