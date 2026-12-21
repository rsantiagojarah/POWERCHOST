mod calendar;
mod curve;
mod dimensions;
use dimensions::Dimensions;
mod heading;
mod reference;
mod rows;

use crate::{save_xlsx, workbook::excel_error};
use rust_xlsxwriter::{Format, FormatAlign as Align, Workbook};
use serde::Deserialize;
use std::path::Path;

#[derive(Default, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
enum Layout {
    #[default]
    Times,
    Value,
    Hh,
    Mixed,
    Resources,
    Quantities,
}

#[derive(Deserialize)]
struct Period {
    start: String,
    finish: String,
    days: u32,
}

#[derive(Deserialize)]
pub struct PlanningGrid {
    #[serde(default)]
    excel_footer: Vec<GridRow>,
    #[serde(default)]
    layout: Layout,
    #[serde(default)]
    dated: bool,
    #[serde(default)]
    periods: Vec<Period>,
    #[serde(default)]
    letterhead_left: String,
    #[serde(default)]
    letterhead_right: String,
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
    #[serde(default)]
    valued: Vec<String>,
    #[serde(default)]
    variable: String,
    #[serde(default)]
    rate: String,
    kind: String,
    depth: usize,
    cells: Vec<String>,
}

const SHEET: &str = "Programación";
const CURVE_DATA: &str = "Datos de curva";
const FIRST: u32 = 6;

const CALENDAR_FIRST: u32 = 10;

impl PlanningGrid {
    fn calendar(&self) -> bool {
        !self.curve && self.layout != Layout::Times
    }
    fn first(&self) -> u32 {
        if self.calendar() {
            CALENDAR_FIRST
        } else {
            FIRST
        }
    }
    fn last(&self) -> u16 {
        (self.columns.len() - 1) as u16
    }
    fn consolidated(&self) -> bool {
        matches!(self.layout, Layout::Resources | Layout::Quantities)
    }
    fn heading(&self) -> &str {
        if self.curve {
            return &self.title;
        }
        match self.layout {
            Layout::Value | Layout::Mixed => "Calendario Valorizado de Avance de Obra",
            Layout::Resources => "Calendario de Utilización de Recursos",
            Layout::Quantities => "Calendario de Utilización de Recursos Por Cantidad",
            Layout::Hh => "Calendario de Avance Físico de Obra",
            Layout::Times => "Tiempos Para Programación",
        }
    }
}

pub fn export_planning_grid(grid: &PlanningGrid, path: &Path) -> Result<(), String> {
    let len = grid.columns.len();
    if !(2..=16384).contains(&len)
        || grid.rows.len() + grid.excel_footer.len() + usize::from(grid.calendar())
            > 1_048_576 - grid.first() as usize
        || grid
            .rows
            .iter()
            .chain(&grid.excel_footer)
            .any(|r| r.cells.len() != len)
        || (grid.calendar() && (grid.periods.is_empty() || len != 7 + grid.periods.len()))
        || (!grid.curve && !grid.calendar() && len != 8)
    {
        return Err("Las dimensiones de la tabla no son válidas para Excel.".into());
    }
    let mut book = Workbook::new();
    let mut layouts = Vec::new();
    if grid.curve {
        book.add_worksheet().set_name("SP0").map_err(excel_error)?;
    }
    if !grid.curve && grid.layout == Layout::Mixed {
        if grid.rows.iter().chain(&grid.excel_footer).any(|r| {
            matches!(r.kind.as_str(), "item" | "resource") && r.valued.len() != grid.periods.len()
        }) {
            return Err("Faltan los importes por período del calendario mixto.".into());
        }
    }
    if grid.calendar() {
        layouts.push(calendar::write(book.add_worksheet(), grid, false).map_err(excel_error)?);
        if grid.layout == Layout::Mixed {
            layouts.push(calendar::write(book.add_worksheet(), grid, true).map_err(excel_error)?);
        } else {
            book.add_worksheet()
                .set_name("Hoja1")
                .map_err(excel_error)?;
        }
    } else {
        write_report(&mut book, grid).map_err(excel_error)?;
    }
    if grid.curve {
        let mut dim = Dimensions::default();
        curve::chart(&mut book, grid, &mut dim)?;
        layouts.push(dim);
    }
    if layouts.is_empty() {
        save_xlsx(&mut book, path)
    } else {
        dimensions::save(&mut book, path, &layouts)
    }
}

fn write_report(
    book: &mut Workbook,
    grid: &PlanningGrid,
) -> Result<(), rust_xlsxwriter::XlsxError> {
    let sheet = book.add_worksheet();
    if grid.curve {
        sheet.set_name(CURVE_DATA)?.set_hidden(true);
    } else {
        sheet.set_name(SHEET)?;
    }
    sheet
        .set_landscape()
        .set_print_fit_to_pages(1, 0)
        .set_print_center_horizontally(true);
    sheet.set_repeat_rows(0, grid.first() - 1)?;
    sheet.set_freeze_panes(grid.first(), if grid.curve { 1 } else { 2 })?;
    heading::write(sheet, grid)?;
    rows::write(sheet, grid)
}

fn cost_month(iso: &str, short: bool) -> String {
    let months = [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
    ];
    let mut parts = iso.split('-');
    let year = parts.next().unwrap_or_default();
    let month = parts.next().and_then(|m| m.parse::<usize>().ok());
    match month {
        Some(m @ 1..=12) if year.len() == 4 => {
            let name = months[m - 1];
            format!("{} - {year}", if short { &name[..3] } else { name })
        }
        _ => iso.into(),
    }
}

fn serif(size: f64) -> Format {
    Format::new()
        .set_font_name("Times New Roman")
        .set_font_size(size)
        .set_bold()
        .set_italic()
        .set_align(Align::VerticalCenter)
}
fn sans(size: f64) -> Format {
    Format::new()
        .set_font_name("Arial Narrow")
        .set_font_size(size)
        .set_align(Align::VerticalCenter)
}

fn numeric_value(text: &str) -> Option<f64> {
    text.trim_end_matches('%')
        .parse::<f64>()
        .ok()
        .filter(|value| value.is_finite())
}
