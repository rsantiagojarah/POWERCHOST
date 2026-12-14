mod files;

use std::path::{Path, PathBuf};

use powerchost_storage::{ProjectArchive, Store, StoredWorkspace};
use serde::Serialize;
use tauri::{State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use crate::advanced::{formulas, programming};
use crate::commands::{background, AppState};

#[derive(Serialize)]
pub struct ImportedProject {
    stored: StoredWorkspace,
    project_id: String,
}

fn validate_modules(archive: &ProjectArchive) -> Result<(), String> {
    for extension in &archive.extensions {
        match extension.feature.as_str() {
            "formulas" => {
                let entries: Vec<formulas::FormulaEntry> =
                    serde_json::from_value(extension.payload.clone())
                        .map_err(|e| format!("Fórmulas incompatibles en el archivo. {e}"))?;
                formulas::validate_entries(&entries)?;
            }
            "programacion" => {
                programming::archive::validate(&extension.payload)?;
            }
            _ => return Err("El archivo contiene un módulo incompatible.".into()),
        }
    }
    Ok(())
}

fn import_file(
    database: &Path,
    path: &Path,
    expected_revision: u64,
    folder_id: Option<&str>,
) -> Result<ImportedProject, String> {
    let archive = files::read(path)?;
    let (stored, project_id) =
        Store::open(database)?.import_project(expected_revision, &archive, folder_id)?;
    Ok(ImportedProject { stored, project_id })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn export_project_archive(
    state: State<'_, AppState>,
    project_id: String,
    expected_revision: u64,
    path: PathBuf,
) -> Result<(), String> {
    let database = state.database.clone();
    background(move || {
        let archive = Store::open(database)?.export_project(&project_id, expected_revision)?;
        files::write(&path, &archive)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn import_project_archive(
    state: State<'_, AppState>,
    expected_revision: u64,
    path: PathBuf,
    folder_id: Option<String>,
) -> Result<ImportedProject, String> {
    let database = state.database.clone();
    background(move || import_file(&database, &path, expected_revision, folder_id.as_deref())).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn select_project_archive(
    state: State<'_, AppState>,
    window: WebviewWindow,
    expected_revision: u64,
    folder_id: Option<String>,
) -> Result<Option<ImportedProject>, String> {
    let database = state.database.clone();
    background(move || {
        let Some(selected) = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Importar obra PowerChost")
            .add_filter("Obra PowerChost", &["powerchost"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = selected
            .into_path()
            .map_err(|_| "Selecciona un archivo local.")?;
        import_file(&database, &path, expected_revision, folder_id.as_deref()).map(Some)
    })
    .await
}
