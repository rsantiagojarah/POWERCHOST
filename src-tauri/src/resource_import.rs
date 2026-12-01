use crate::commands::background;
use powerchost_reports::{read_resource_import, ResourceImportFile};
use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub async fn select_resource_import(
    window: WebviewWindow,
) -> Result<Option<ResourceImportFile>, String> {
    background(move || {
        let selected = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Importar insumos y precios")
            .add_filter("Libro de Excel", &["xlsx", "xls"])
            .blocking_pick_file();
        let Some(selected) = selected else {
            return Ok(None);
        };
        let path = selected
            .into_path()
            .map_err(|_| "Selecciona un archivo local de Excel.")?;
        read_resource_import(&path).map(Some)
    })
    .await
}
