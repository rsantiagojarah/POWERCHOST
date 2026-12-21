use crate::{save_xlsx, workbook::excel_error};
use rust_xlsxwriter::{Chart, ChartType, ExcelDateTime, Format, Workbook};
use serde::Deserialize;
use std::path::Path;

#[derive(Deserialize)]
pub struct PlanningGrid {
    title: String,
    project: String,
    budget: String,
    client: String,
    location: String,
    date: String,
    unit: String,
    columns: Vec<String>,
    rows: Vec<GridRow>,
    curve: bool,
    curve_series_count: usize,
}

#[derive(Deserialize)]
struct GridRow {
    kind: String,
    depth: usize,
    cells: Vec<String>,
}

const SHEET: &str = "Programación";
const CURVE_DATA: &str = "Datos de curva";
const FIRST: u32 = 6;

pub fn export_planning_grid(grid: &PlanningGrid, path: &Path) -> Result<(), String> {
    let len = grid.columns.len();
    if !(2..=16384).contains(&len)
        || grid.rows.len() > 1_048_576 - FIRST as usize
        || grid.rows.iter().any(|r| r.cells.len() != len)
    {
        return Err("Las dimensiones de la tabla no son válidas para Excel.".into());
    }
    let mut book = Workbook::new();
    let sheet = book.add_worksheet();
    sheet.set_name(SHEET).map_err(excel_error)?;
    sheet.set_landscape().set_print_fit_to_pages(1, 0);
    sheet.set_repeat_rows(0, FIRST - 1).map_err(excel_error)?;
    sheet
        .set_freeze_panes(FIRST, if grid.curve { 1 } else { 2 })
        .map_err(excel_error)?;
    let head = Format::new()
        .set_bold()
        .set_font_color(0xffffff)
        .set_background_color(0x175968);
    let subtitle = Format::new().set_bold().set_font_color(0x124254);
    for (n, text) in [
        grid.title.clone(),
        format!(
            "Obra · {}    |    Presupuesto · {}",
            grid.project, grid.budget
        ),
        format!(
            "Cliente · {}    |    Ubicación · {}",
            grid.client, grid.location
        ),
        format!(
            "Fecha de costos · {}    |    Unidad · {}",
            grid.date, grid.unit
        ),
    ]
    .iter()
    .enumerate()
    {
        sheet
            .write_string_with_format(n as u32, 0, text, if n == 0 { &head } else { &subtitle })
            .map_err(excel_error)?;
    }
    sheet.set_row_height(FIRST - 1, 52).map_err(excel_error)?;
    for (i, label) in grid.columns.iter().enumerate() {
        let width = match (grid.curve, i) {
            (false, 1) => 58,
            (false, 2) => 12,
            (true, _) => 32,
            _ => 19,
        };
        sheet
            .set_column_width(i as u16, width)
            .map_err(excel_error)?;
        sheet
            .write_string_with_format(FIRST - 1, i as u16, label, &head.clone().set_text_wrap())
            .map_err(excel_error)?;
    }
    for (i, row) in grid.rows.iter().enumerate() {
        let bold = matches!(row.kind.as_str(), "sub" | "title" | "total" | "summary");
        let style = if bold {
            subtitle.clone().set_background_color(0xe1eff4)
        } else {
            Format::new()
        };
        for (j, text) in row.cells.iter().enumerate() {
            let r = FIRST + i as u32;
            let col = j as u16;
            if j >= if grid.curve { 1 } else { 3 } {
                if let Some(value) = numeric_value(text) {
                    let pattern = if text.ends_with('%') {
                        r#"0.00"%""#
                    } else if matches!(grid.columns[j].as_str(), "Tiempo" | "Nc") {
                        "0"
                    } else if grid.columns[j] == "Tu" {
                        "0.0000"
                    } else {
                        "#,##0.00########"
                    };
                    sheet
                        .write_number_with_format(
                            r,
                            col,
                            value,
                            &style.clone().set_num_format(pattern),
                        )
                        .map_err(excel_error)?;
                    continue;
                }
            }
            let indent = if !grid.curve && j == 1 {
                row.depth.min(15) as u8
            } else {
                0
            };
            sheet
                .write_string_with_format(r, col, text, &style.clone().set_indent(indent))
                .map_err(excel_error)?;
        }
    }
    if grid.curve {
        chart(&mut book, grid)?;
    }
    save_xlsx(&mut book, path)
}

fn chart(book: &mut Workbook, grid: &PlanningGrid) -> Result<(), String> {
    let count = grid.curve_series_count;
    if grid.rows.is_empty() || count == 0 || count > 255 || count >= grid.columns.len() {
        return Err("Revisa las series de la curva antes de exportar.".into());
    }
    let mut chart = Chart::new(ChartType::ScatterStraightWithMarkers);
    chart.show_hidden_data();
    chart.title().set_name(grid.title.as_str());
    let data = book.add_worksheet();
    data.set_name(CURVE_DATA)
        .map_err(excel_error)?
        .set_hidden(true);
    let date_time_format = Format::new().set_num_format("yyyy-mm-dd hh:mm:ss");
    let (mut first_date, mut last_date) = (f64::INFINITY, f64::NEG_INFINITY);
    let (mut min_percent, mut max_percent) = (0.0_f64, 100.0_f64);
    for col in 1..=count as u16 {
        let x_col = (col - 1) * 2;
        let y_col = x_col + 1;
        let mut row = 0;
        for entry in &grid.rows {
            let Some(percent) = numeric_value(&entry.cells[col as usize]) else {
                continue;
            };
            let date = ExcelDateTime::parse_from_str(&entry.cells[0]).map_err(excel_error)?;
            // Each series begins at midnight with its zero origin. Cuts close at the end of their day.
            let date = if row == 0 && percent == 0.0 {
                date
            } else {
                date.and_hms_milli(23, 59, 59, 999).map_err(excel_error)?
            }
            .to_excel();
            data.write_number_with_format(row, x_col, date, &date_time_format)
                .map_err(excel_error)?;
            data.write_number(row, y_col, percent)
                .map_err(excel_error)?;
            first_date = first_date.min(date);
            last_date = last_date.max(date);
            min_percent = min_percent.min(percent);
            max_percent = max_percent.max(percent);
            row += 1;
        }
        if row == 0 {
            continue;
        }
        chart
            .add_series()
            .set_name((SHEET, FIRST - 1, col))
            .set_categories((CURVE_DATA, 0, x_col, row - 1, x_col))
            .set_values((CURVE_DATA, 0, y_col, row - 1, y_col));
    }
    if !first_date.is_finite() {
        return Err("Agrega al menos un punto válido a la curva antes de exportar.".into());
    }
    if first_date == last_date {
        last_date += 1.0;
    }
    chart
        .x_axis()
        .set_min(first_date)
        .set_max(last_date)
        .set_major_unit(((last_date - first_date) / 7.0).ceil())
        .set_num_format("dd/mm/yyyy")
        .set_name("Fecha de corte");
    chart
        .y_axis()
        .set_min(min_percent)
        .set_max(max_percent)
        .set_name("Avance acumulado (%)");
    book.worksheet_from_index(0)
        .map_err(excel_error)?
        .insert_chart(FIRST, grid.columns.len().min(16370) as u16, &chart)
        .map_err(excel_error)?;
    Ok(())
}

fn numeric_value(text: &str) -> Option<f64> {
    text.trim_end_matches('%')
        .parse::<f64>()
        .ok()
        .filter(|value| value.is_finite())
}
