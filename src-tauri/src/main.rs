#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod advanced;
mod commands;
mod resource_import;

use advanced::{formulas, programming};
use commands::{
    calculate_budget, export_budget, load_workspace, preview_analysis, preview_budget,
    preview_resource_usage, register_catalog_analysis, replace_resource, save_workspace, AppState,
};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

fn main() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let directory = data_directory(app.path().app_local_data_dir()?);
            fs::create_dir_all(&directory)?;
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
            calculate_budget,
            preview_budget,
            preview_analysis,
            replace_resource,
            preview_resource_usage,
            export_budget,
            resource_import::select_resource_import,
            programming::export_project_schedule,
            programming::import_project_schedule,
            programming::load_project_schedule,
            programming::preview_calendar,
            programming::export_calendar,
            formulas::calculate_formula,
            formulas::load_formula_definitions,
            formulas::save_formula_definitions
        ])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        eprintln!("No se pudo abrir PowerChost: {error}");
        std::process::exit(1);
    }
}

fn data_directory(default: PathBuf) -> PathBuf {
    #[cfg(debug_assertions)]
    if let Some(directory) = std::env::var_os("POWERCHOST_TEST_DATA_DIR") {
        return PathBuf::from(directory);
    }
    default
}
