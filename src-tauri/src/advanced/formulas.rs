use std::collections::HashSet;

use powerchost_formula::{FormulaDefinition, FormulaResult};
use powerchost_storage::Store;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::budget_context;
use crate::commands::{background, AppState};

const FEATURE: &str = "formulas";

#[derive(Deserialize, Serialize)]
pub struct FormulaEntry {
    id: String,
    definition: FormulaDefinition,
}

pub(crate) fn validate_entries(entries: &[FormulaEntry]) -> Result<(), String> {
    let mut ids = HashSet::new();
    if entries
        .iter()
        .any(|entry| entry.id.trim().is_empty() || !ids.insert(&entry.id))
    {
        return Err("Cada fórmula debe tener un identificador único.".into());
    }
    Ok(())
}

#[derive(Default, Serialize)]
pub struct Formulas {
    version: u64,
    entries: Vec<FormulaEntry>,
}

#[tauri::command(rename_all = "snake_case")]
pub async fn calculate_formula(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    definition: FormulaDefinition,
) -> Result<FormulaResult, String> {
    let database = state.database.clone();
    background(move || {
        let (budget, resources) =
            budget_context(&Store::open(database)?, &budget_id, expected_revision)?;
        powerchost_formula::calculate_formula(&budget, &resources, &definition)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn load_formula_definitions(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
) -> Result<Formulas, String> {
    let database = state.database.clone();
    background(move || {
        let stored =
            Store::open(database)?.load_extension(&budget_id, FEATURE, expected_revision)?;
        Ok(stored
            .map(|value| Formulas {
                version: value.version,
                entries: value.data,
            })
            .unwrap_or_default())
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn save_formula_definitions(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
    entries: Vec<FormulaEntry>,
) -> Result<Formulas, String> {
    let database = state.database.clone();
    background(move || {
        validate_entries(&entries)?;
        let version = Store::open(database)?.save_extension(
            &budget_id,
            FEATURE,
            expected_revision,
            expected_version,
            &entries,
        )?;
        Ok(Formulas { version, entries })
    })
    .await
}
