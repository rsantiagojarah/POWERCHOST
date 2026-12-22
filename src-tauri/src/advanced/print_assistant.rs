use std::path::PathBuf;

use powerchost_domain::{Budget, Project, ProjectCatalogs, Resource};
use powerchost_reports::{export_print, PrintFormula, PrintSelection};
use powerchost_storage::Store;
use tauri::{State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use super::formulas::{validate_scope, FormulaEntry, FEATURE};
use crate::commands::{background, AppState};

#[tauri::command]
pub async fn select_print_directory(
    window: WebviewWindow,
    current: PathBuf,
) -> Result<Option<PathBuf>, String> {
    background(move || {
        let mut picker = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Carpeta destino para los informes Excel");
        if current.is_dir() {
            picker = picker.set_directory(current);
        }
        picker
            .blocking_pick_folder()
            .map(|selected| {
                selected
                    .into_path()
                    .map_err(|_| "Selecciona una carpeta local.".into())
            })
            .transpose()
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn export_print_reports(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    expected_formula_version: u64,
    project: Project,
    budget: Budget,
    resources: Vec<Resource>,
    catalogs: ProjectCatalogs,
    selection: PrintSelection,
    path: PathBuf,
) -> Result<usize, String> {
    if budget.id != budget_id {
        return Err("La revisión de los informes cambió. Vuelve a abrir el asistente.".into());
    }
    if !path.is_absolute() {
        return Err("Indica la ruta completa de la carpeta destino.".into());
    }
    let database = state.database.clone();
    background(move || {
        let formulas = if selection.formulas.is_empty() && selection.groupings.is_empty() {
            Vec::new()
        } else {
            let store = Store::open(database)?;
            let stored = store
                .load_extension::<Vec<FormulaEntry>>(&budget.id, FEATURE, expected_revision)?
                .ok_or("La revisión no tiene fórmulas guardadas.")?;
            if stored.version != expected_formula_version {
                return Err("Las fórmulas cambiaron. Vuelve a abrir el asistente.".into());
            }
            for entry in &stored.data {
                if selection.formulas.contains(&entry.id) || selection.groupings.contains(&entry.id)
                {
                    validate_scope(&budget, entry)?;
                }
            }
            stored
                .data
                .into_iter()
                .map(|entry| PrintFormula {
                    id: entry.id,
                    definition: entry.definition,
                })
                .collect()
        };
        export_print(
            &project, &budget, &resources, &catalogs, &formulas, &selection, &path,
        )
    })
    .await
}
