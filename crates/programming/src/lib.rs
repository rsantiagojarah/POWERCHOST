mod export;
mod import;
mod project_bridge;

pub use import::validate_schedule;

use powerchost_domain::{Budget, BudgetTotals};
use project_bridge::Bridge;
use serde::{Deserialize, Serialize};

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
    include_str!("export.ps1"),
    "\n",
    include_str!("import.ps1"),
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
    let mut bridge = Bridge::start(PROJECT_SCRIPT)?;
    let _: () = bridge.request("export", &request)?;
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
    if let Some(session) = session {
        if session.budget_id != budget.id || session.export_token != export_token {
            return Err(
                "La sesión de Project no coincide con la última exportación del presupuesto."
                    .into(),
            );
        }
        if session.bridge.is_connected() {
            let imported = session.bridge.request("import", &request)?;
            return import::reconcile(budget, &request, imported);
        }
    }
    let mut bridge = Bridge::start(PROJECT_SCRIPT)?;
    let imported = bridge.request("recover", &request)?;
    import::reconcile(budget, &request, imported)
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
