mod export;
mod import;
mod planned_time;
mod project_bridge;

pub use import::{validate_horizon, validate_schedule};
pub use planned_time::planned_time;

use powerchost_domain::{Budget, BudgetTotals};
use project_bridge::Bridge;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Schedule {
    pub budget_id: String,
    pub tasks: Vec<ScheduledTask>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct ScheduledTask {
    pub node_id: String,
    pub start: String,
    pub finish: String,
    pub duration_minutes: u32,
    pub days: Vec<WorkDay>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct WorkDay {
    pub date: String,
    pub minutes: u32,
}

pub struct ProjectSession {
    budget_id: String,
    export_token: String,
    bridge: Bridge,
}

const PROJECT_MARKER: &str = "POWERCHOST:1:TASK:";
const DOCUMENT_MARKER: &str = "POWERCHOST:1:DOC:";
const PROJECT_SCRIPT: &str = concat!(
    include_str!("project_xml.ps1"),
    "\n",
    include_str!("bulk.ps1"),
    "\n",
    include_str!("export.ps1"),
    "\n",
    include_str!("import.ps1"),
    "\n",
    include_str!("update.ps1"),
    "\n",
    include_str!("session.ps1"),
);

/// Creates a new unsaved project in Microsoft Project Desktop.
pub fn export_to_project(
    budget: &Budget,
    totals: &BudgetTotals,
    export_token: &str,
) -> Result<ProjectSession, String> {
    let request = export::request(budget, totals, export_token)?;
    create_project(budget, export_token, request, &budget.name, "")
}

/// Exports the budget hierarchy using the planned whole days for each task.
pub fn export_planned(
    budget: &Budget,
    totals: &BudgetTotals,
    token: &str,
    crews: &HashMap<String, u32>,
    format_bars: bool,
    project: &powerchost_domain::Project,
) -> Result<ProjectSession, String> {
    let request = export::request_planned(budget, totals, token, crews, format_bars)?;
    create_project(budget, token, request, &project.name, &project.location)
}

fn create_project(
    budget: &Budget,
    export_token: &str,
    request: export::ExportRequest,
    project_name: &str,
    location: &str,
) -> Result<ProjectSession, String> {
    #[derive(Serialize)]
    struct NewDocument<'a> {
        #[serde(flatten)]
        request: &'a export::ExportRequest,
        template_path: &'a std::path::Path,
        project_name: &'a str,
        location: &'a str,
    }
    // Project requires a filesystem path. Projects.Add loads a new independent
    // document synchronously, so the source can disappear after the request.
    let folder = tempfile::tempdir().map_err(|err| err.to_string())?;
    let template = folder.path().join("POWERCHOST.mpp");
    std::fs::write(&template, include_bytes!("../assets/POWERCHOST.mpp"))
        .map_err(|err| format!("No se pudo preparar la plantilla de Project. {err}"))?;
    let mut bridge = Bridge::start(PROJECT_SCRIPT)?;
    let _: () = bridge.request(
        "export",
        &NewDocument {
            request: &request,
            template_path: &template,
            project_name,
            location,
        },
    )?;
    Ok(ProjectSession {
        budget_id: budget.id.clone(),
        export_token: export_token.into(),
        bridge,
    })
}

/// Reads the exported project retained by the session or recovers the matching open document.
pub fn import_from_project(
    budget: &Budget,
    export_token: &str,
    session: Option<&mut ProjectSession>,
) -> Result<Schedule, String> {
    let request = import::request(budget, export_token)?;
    let imported = request_project(budget, export_token, session, "import", "recover", &request)?;
    import::reconcile(budget, &request, imported)
}

/// Refreshes durations in the linked Project document after validating its identity and outline.
pub fn update_planned(
    budget: &Budget,
    totals: &BudgetTotals,
    token: &str,
    crews: &HashMap<String, u32>,
    format_bars: bool,
    session: Option<&mut ProjectSession>,
) -> Result<(), String> {
    let request = export::request_planned(budget, totals, token, crews, format_bars)?;
    request_project(budget, token, session, "update", "update-recover", &request)
}

/// Reads the schedule and the overall start and finish dates without editing Project.
pub fn read_planned(
    budget: &Budget,
    token: &str,
    session: Option<&mut ProjectSession>,
) -> Result<(Schedule, String, String), String> {
    let request = import::request_planned(budget, token)?;
    let imported = request_project(budget, token, session, "import", "recover", &request)?;
    import::reconcile_planned(budget, &request, imported)
}

fn request_project<T: serde::de::DeserializeOwned>(
    budget: &Budget,
    export_token: &str,
    session: Option<&mut ProjectSession>,
    action: &str,
    recovery_action: &str,
    request: &impl Serialize,
) -> Result<T, String> {
    if let Some(session) = session {
        if session.budget_id != budget.id || session.export_token != export_token {
            return Err(
                "La sesión de Project no coincide con la última exportación del presupuesto."
                    .into(),
            );
        }
        if session.bridge.is_connected() {
            return session.bridge.request(action, request);
        }
    }
    let mut bridge = Bridge::start(PROJECT_SCRIPT)?;
    bridge.request(recovery_action, request)
}

fn marker(budget_id: &str, export_token: &str, node_id: &str) -> Result<String, String> {
    encode_marker(PROJECT_MARKER, &[budget_id, export_token, node_id])
}

fn document_marker(budget_id: &str, export_token: &str) -> Result<String, String> {
    encode_marker(DOCUMENT_MARKER, &[budget_id, export_token])
}

fn encode_marker(prefix: &str, ids: &[&str]) -> Result<String, String> {
    if ids.iter().any(|id| id.is_empty()) {
        return Err("El presupuesto, las partidas y la exportación necesitan identificadores para usar Project.".into());
    }
    let identity = serde_json::to_string(ids)
        .map_err(|error| format!("No se pudo preparar el identificador de Project. {error}"))?;
    let marker = format!("{prefix}{identity}");
    if marker.encode_utf16().count() > 255 {
        return Err("El identificador supera el espacio de Texto30 en Project.".into());
    }
    Ok(marker)
}

#[cfg(test)]
mod tests;
