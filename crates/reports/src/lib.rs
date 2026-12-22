mod calendar;
mod formula;
mod planning_grid;
mod print;
pub use planning_grid::{export_planning_grid, PlanningGrid};
pub use print::{export_print, PrintFormula, PrintSelection};
mod resource_import;
mod workbook;

pub use calendar::export_calendar;
pub use formula::{export_formula, FormulaReport};
pub use resource_import::{read_resource_import, ResourceImportFile};

use powerchost_domain::{calculate_budget, Budget, Resource};
use rust_xlsxwriter::Workbook;
use serde::Deserialize;
use std::path::Path;

pub fn export_budget(budget: &Budget, resources: &[Resource], path: &Path) -> Result<(), String> {
    export_budget_with_letterhead(budget, resources, path, None)
}

#[derive(Deserialize)]
pub struct BudgetLetterhead {
    pub letterhead_left: String,
    pub letterhead_right: String,
}

pub fn export_budget_with_letterhead(
    budget: &Budget,
    resources: &[Resource],
    path: &Path,
    letterhead: Option<&BudgetLetterhead>,
) -> Result<(), String> {
    let totals = calculate_budget(budget, resources)?;
    let mut workbook = Workbook::new();
    workbook::budget_sheet(workbook.add_worksheet(), budget, &totals)?;
    workbook::analyses_sheet(workbook.add_worksheet(), budget, resources, &totals)?;
    workbook::resources_sheet(workbook.add_worksheet(), budget, resources, &totals)?;
    if let Some(letterhead) = letterhead
        .filter(|entry| !entry.letterhead_left.is_empty() || !entry.letterhead_right.is_empty())
    {
        let left = letterhead.letterhead_left.replace('&', "&&");
        let right = letterhead.letterhead_right.replace('&', "&&");
        let header = format!("&L{left}&R{right}");
        if header.encode_utf16().count() > 255 {
            return Err(
                "Reduce los textos del membrete para que entren en el encabezado de Excel.".into(),
            );
        }
        for sheet in workbook.worksheets_mut() {
            sheet.set_header(header.as_str());
        }
    }
    save_xlsx(&mut workbook, path)
}

fn save_xlsx(workbook: &mut Workbook, path: &Path) -> Result<(), String> {
    write_xlsx(path, |out| {
        workbook
            .save_to_writer(out)
            .map_err(|error| format!("No se pudo generar el archivo Excel: {error}"))
    })
}

fn write_xlsx(
    path: &Path,
    write: impl FnOnce(&mut std::fs::File) -> Result<(), String>,
) -> Result<(), String> {
    let is_xlsx = path.extension().and_then(|ext| ext.to_str());
    if !is_xlsx.is_some_and(|ext| ext.eq_ignore_ascii_case("xlsx")) {
        return Err("El reporte debe guardarse como archivo .xlsx.".into());
    }

    let directory = path
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty());
    let directory = directory.unwrap_or_else(|| Path::new("."));
    let mut pending = tempfile::NamedTempFile::new_in(directory)
        .map_err(|error| format!("No se pudo preparar el reporte: {error}"))?;
    write(pending.as_file_mut())?;
    pending.persist_noclobber(path).map_err(|error| {
        format!("No se pudo guardar el reporte. Elige un archivo nuevo: {error}")
    })?;
    Ok(())
}
