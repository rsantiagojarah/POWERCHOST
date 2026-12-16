use powerchost_domain::{
    Analysis, AnalysisPreview, Budget, BudgetPreview, BudgetTotals, Project, ProjectCatalogs,
    Resource, ResourceUsage, Workspace,
};
use powerchost_storage::{Store, StoredWorkspace};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::State;

pub struct AppState {
    pub database: PathBuf,
    pub project_session: Mutex<Option<(String, powerchost_programming::ProjectSession)>>,
}

pub(crate) async fn background<T: Send + 'static>(
    operation: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(operation)
        .await
        .map_err(|error| format!("No se completó la operación: {error}"))?
}

#[tauri::command]
pub async fn load_workspace(state: State<'_, AppState>) -> Result<StoredWorkspace, String> {
    let database = state.database.clone();
    background(move || Store::open(database)?.load()).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn save_workspace(
    state: State<'_, AppState>,
    expected_revision: u64,
    data: Workspace,
) -> Result<StoredWorkspace, String> {
    let database = state.database.clone();
    background(move || Store::open(database)?.save(expected_revision, &data)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn register_catalog_analysis(
    state: State<'_, AppState>,
    expected_revision: u64,
    project: Project,
    budget_id: String,
    analysis: Analysis,
    catalogs: Option<ProjectCatalogs>,
) -> Result<StoredWorkspace, String> {
    let database = state.database.clone();
    background(move || {
        Store::open(database)?.register_analysis_with_catalogs(
            expected_revision,
            &project,
            &budget_id,
            &analysis,
            catalogs.as_ref(),
        )
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn register_catalog_analysis_graph(
    state: State<'_, AppState>,
    expected_revision: u64,
    project: Project,
    budget_id: String,
    analyses: Vec<Analysis>,
    catalogs: Option<ProjectCatalogs>,
) -> Result<StoredWorkspace, String> {
    let database = state.database.clone();
    background(move || {
        Store::open(database)?.register_analysis_graph(
            expected_revision,
            &project,
            &budget_id,
            &analyses,
            catalogs.as_ref(),
        )
    })
    .await
}

#[tauri::command]
pub async fn calculate_budget(
    budget: Budget,
    resources: Vec<Resource>,
) -> Result<BudgetTotals, String> {
    background(move || powerchost_domain::calculate_budget(&budget, &resources)).await
}

#[tauri::command]
pub async fn preview_budget(
    budget: Budget,
    resources: Vec<Resource>,
) -> Result<BudgetPreview, String> {
    background(move || powerchost_domain::preview_budget(&budget, &resources)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_analysis(
    budget: Budget,
    resources: Vec<Resource>,
    analysis_id: String,
) -> Result<AnalysisPreview, String> {
    background(move || powerchost_domain::preview_analysis(&budget, &resources, &analysis_id)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn replace_resource(
    budget: Budget,
    resources: Vec<Resource>,
    source_id: String,
    destination_id: String,
    factor: String,
) -> Result<Vec<Analysis>, String> {
    background(move || {
        powerchost_domain::replace_resource(
            &budget,
            &resources,
            &source_id,
            &destination_id,
            &factor,
        )
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_resource_usage(
    budget: Budget,
    resources: Vec<Resource>,
    sub_budget_id: String,
) -> Result<Vec<ResourceUsage>, String> {
    background(move || {
        powerchost_domain::preview_resource_usage(&budget, &resources, &sub_budget_id)
    })
    .await
}

#[tauri::command]
pub async fn export_budget(
    budget: Budget,
    resources: Vec<Resource>,
    path: String,
    letterhead: Option<powerchost_reports::BudgetLetterhead>,
) -> Result<(), String> {
    background(move || {
        powerchost_reports::export_budget_with_letterhead(
            &budget,
            &resources,
            Path::new(&path),
            letterhead.as_ref(),
        )
    })
    .await
}
