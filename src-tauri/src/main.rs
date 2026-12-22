#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod advanced;
mod commands;
mod project_exchange;
mod resource_import;
mod title_catalog;

use advanced::{formulas, print_assistant, programming};
use commands::{
    calculate_budget, export_budget, load_workspace, preview_analysis, preview_budget,
    preview_resource_usage, register_catalog_analysis, register_catalog_analysis_graph,
    replace_resource, save_workspace, AppState,
};
use std::path::PathBuf;
use std::{fs, io};
use tauri::Manager;

fn main() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let requested = std::env::var_os("POWERCHOST_TEST_DATA_DIR").map(PathBuf::from);
            let session = std::env::var("POWERCHOST_TEST_SESSION").ok();
            let directory = prepare_data_directory(
                app.path().app_local_data_dir()?,
                requested,
                session.as_deref(),
                cfg!(debug_assertions),
            )?;
            app.manage(AppState {
                database: directory.join("powerchost.sqlite3"),
                project_session: Default::default(),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_workspace,
            save_workspace,
            register_catalog_analysis,
            register_catalog_analysis_graph,
            title_catalog::update_title_catalog,
            calculate_budget,
            preview_budget,
            preview_analysis,
            replace_resource,
            preview_resource_usage,
            export_budget,
            print_assistant::select_print_directory,
            print_assistant::export_print_reports,
            project_exchange::export_project_archive,
            project_exchange::import_project_archive,
            project_exchange::select_project_archive,
            resource_import::select_resource_import,
            programming::export_project_schedule,
            programming::import_project_schedule,
            programming::load_project_schedule,
            programming::preview_calendar,
            programming::export_calendar,
            programming::plan::load_plan,
            programming::plan::save_plan,
            programming::plan::plan_report,
            programming::export_planning_grid,
            programming::sync::send_plan,
            programming::sync::read_plan,
            programming::sync::accept_plan,
            formulas::calculate_formula,
            formulas::preview_formula,
            formulas::export_formula,
            formulas::load_formula_definitions,
            formulas::save_formula_definitions
        ])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        eprintln!("No se pudo abrir PowerChost: {error}");
        std::process::exit(1);
    }
}

fn data_directory(
    default: PathBuf,
    requested: Option<PathBuf>,
    allow_override: bool,
) -> io::Result<PathBuf> {
    match requested {
        None => Ok(default),
        Some(_) if !allow_override => Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "La aplicación de producción no admite POWERCHOST_TEST_DATA_DIR.",
        )),
        Some(directory) if directory.as_os_str().is_empty() => Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "POWERCHOST_TEST_DATA_DIR debe indicar un directorio de prueba.",
        )),
        Some(directory) => Ok(directory),
    }
}

fn prepare_data_directory(
    default: PathBuf,
    requested: Option<PathBuf>,
    session: Option<&str>,
    allow_override: bool,
) -> io::Result<PathBuf> {
    let test_session = session.filter(|_| requested.is_some());
    let directory = data_directory(default, requested, allow_override)?;
    fs::create_dir_all(&directory)?;
    if let Some(test_session) = test_session {
        fs::write(directory.join(".powerchost-test-session"), test_session)?;
    }
    Ok(directory)
}

#[cfg(test)]
mod tests {
    use super::{data_directory, prepare_data_directory};
    use std::{fs, io, path::PathBuf};
    use uuid::Uuid;

    fn test_path() -> PathBuf {
        std::env::temp_dir().join(format!("powerchost-test-session-{}", Uuid::new_v4()))
    }

    #[test]
    fn normal_start_uses_default_directory() {
        for allow_override in [true, false] {
            let default = PathBuf::from("datos-normales");
            assert_eq!(
                data_directory(default.clone(), None, allow_override).unwrap(),
                default
            );
        }
    }

    #[test]
    fn debug_start_uses_requested_directory() {
        let requested = PathBuf::from("datos-de-prueba");
        assert_eq!(
            data_directory(
                PathBuf::from("datos-normales"),
                Some(requested.clone()),
                true
            )
            .unwrap(),
            requested
        );
    }

    #[test]
    fn release_start_rejects_requested_directory() {
        let result = data_directory(
            PathBuf::from("datos-normales"),
            Some(PathBuf::from("datos-de-prueba")),
            false,
        );
        assert_eq!(result.unwrap_err().kind(), io::ErrorKind::PermissionDenied);
    }

    #[test]
    fn debug_start_writes_exact_test_session_receipt() {
        let directory = test_path();
        let normal = directory.join("normal");
        let session = Uuid::new_v4().to_string();
        let selected = prepare_data_directory(
            normal.clone(),
            Some(directory.clone()),
            Some(&session),
            true,
        )
        .unwrap();
        let receipt = directory.join(".powerchost-test-session");
        let bytes = fs::read(&receipt);
        if receipt.exists() {
            fs::remove_file(receipt).unwrap();
        }
        let normal_exists = normal.exists();
        fs::remove_dir(&directory).unwrap();
        assert_eq!(selected, directory);
        assert!(!normal_exists);
        assert_eq!(bytes.unwrap(), session.as_bytes());
    }

    #[test]
    fn normal_start_ignores_session_without_requested_directory() {
        let directory = test_path();
        let session = Uuid::new_v4().to_string();
        let selected =
            prepare_data_directory(directory.clone(), None, Some(&session), true).unwrap();
        let receipt_exists = directory.join(".powerchost-test-session").exists();
        fs::remove_dir(&directory).unwrap();
        assert_eq!(selected, directory);
        assert!(!receipt_exists);
    }

    #[test]
    fn release_start_rejects_test_directory_before_creating_any_directory() {
        let normal = test_path();
        let requested = test_path();
        let session = Uuid::new_v4().to_string();
        let result = prepare_data_directory(
            normal.clone(),
            Some(requested.clone()),
            Some(&session),
            false,
        );
        assert_eq!(result.unwrap_err().kind(), io::ErrorKind::PermissionDenied);
        assert!(!normal.exists());
        assert!(!requested.exists());
    }
}
