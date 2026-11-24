mod calendar;
mod workbook;

pub use calendar::export_calendar;

use powerchost_domain::{calculate_budget, Budget, Resource};
use rust_xlsxwriter::Workbook;
use std::path::Path;

pub fn export_budget(budget: &Budget, resources: &[Resource], path: &Path) -> Result<(), String> {
    let totals = calculate_budget(budget, resources)?;
    let mut workbook = Workbook::new();
    workbook::budget_sheet(workbook.add_worksheet(), budget, &totals)?;
    workbook::analyses_sheet(workbook.add_worksheet(), budget, resources, &totals)?;
    workbook::resources_sheet(workbook.add_worksheet(), budget, resources, &totals)?;
    save_xlsx(&mut workbook, path)
}

fn save_xlsx(workbook: &mut Workbook, path: &Path) -> Result<(), String> {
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
    workbook
        .save_to_writer(pending.as_file_mut())
        .map_err(|error| format!("No se pudo generar el archivo Excel: {error}"))?;
    pending.persist_noclobber(path).map_err(|error| {
        format!("No se pudo guardar el reporte. Elige un archivo nuevo: {error}")
    })?;
    Ok(())
}
