use powerchost_domain::TitleCatalogAction;
use powerchost_storage::{Store, TitleCatalogReceipt};
use tauri::State;

use crate::commands::{background, AppState};

#[tauri::command(rename_all = "snake_case")]
pub async fn update_title_catalog(
    state: State<'_, AppState>,
    expected_revision: u64,
    action: TitleCatalogAction,
) -> Result<TitleCatalogReceipt, String> {
    let database = state.database.clone();
    background(move || Store::open(database)?.update_title_catalog(expected_revision, action)).await
}
