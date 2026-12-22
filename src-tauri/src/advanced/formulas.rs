use powerchost_domain::Budget;
use powerchost_reports::FormulaReport;
use std::collections::{BTreeMap, HashSet};
use std::path::PathBuf;

use powerchost_formula::{FormulaDefinition, FormulaResult};
use powerchost_storage::Store;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::budget_context;
use crate::commands::{background, AppState};

pub(super) const FEATURE: &str = "formulas";

#[derive(Deserialize, Serialize)]
pub struct FormulaEntry {
    pub(super) id: String,
    #[serde(default)]
    code: Option<String>,
    pub(super) definition: FormulaDefinition,
}

pub(crate) fn validate_entries(entries: &[FormulaEntry]) -> Result<(), String> {
    let mut ids = HashSet::new();
    let mut codes = HashSet::new();
    for entry in entries {
        if let Some(code) = &entry.code {
            if code.trim().is_empty() || !codes.insert(code.trim().to_lowercase()) {
                return Err("Cada fórmula requiere un código único.".into());
            }
        }
    }
    if entries
        .iter()
        .any(|entry| entry.id.trim().is_empty() || !ids.insert(entry.id.trim()))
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

pub(super) fn validate_scope(budget: &Budget, entry: &FormulaEntry) -> Result<(), String> {
    let def = &entry.definition;
    if def.name.trim().is_empty() {
        return Err("Indica la descripción de la fórmula.".into());
    }
    let mut ids = HashSet::new();
    for id in &def.sub_budget_ids {
        if !ids.insert(id) || !budget.sub_budgets.iter().any(|s| s.id == *id) {
            return Err(format!(
                "Subpresupuesto repetido o inexistente en «{}».",
                def.name
            ));
        }
    }
    if def
        .overhead_profit_index
        .as_ref()
        .is_some_and(|s| s.trim().is_empty())
    {
        return Err(
            "Elige un IU para gastos generales y utilidad o deja la opción sin asignar.".into(),
        );
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_formula(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    definition: FormulaDefinition,
) -> Result<FormulaResult, String> {
    let database = state.database.clone();
    background(move || {
        let (budget, resources) =
            budget_context(&Store::open(database)?, &budget_id, expected_revision)?;
        powerchost_formula::preview_formula(&budget, &resources, &definition)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn export_formula(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    entry: FormulaEntry,
    names: BTreeMap<String, String>,
    path: PathBuf,
) -> Result<(), String> {
    let database = state.database.clone();
    background(move || {
        let stored = Store::open(database)?.load()?;
        if stored.revision != expected_revision {
            return Err("El presupuesto cambió. Vuelve a abrirlo antes de exportar.".into());
        }
        let (project, budget) = stored
            .data
            .projects
            .iter()
            .find_map(|p| p.budgets.iter().find(|b| b.id == budget_id).map(|b| (p, b)))
            .ok_or("El presupuesto solicitado no existe.")?;
        validate_entries(std::slice::from_ref(&entry))?;
        validate_scope(budget, &entry)?;
        let definition = entry.definition;
        let result =
            powerchost_formula::preview_formula(budget, &stored.data.resources, &definition)?;
        let sub_budgets = budget
            .sub_budgets
            .iter()
            .filter(|s| {
                definition.sub_budget_ids.is_empty() || definition.sub_budget_ids.contains(&s.id)
            })
            .map(|s| s.name.clone())
            .collect();
        powerchost_reports::export_formula(
            &FormulaReport {
                project: project.name.clone(),
                client: project.client.clone(),
                location: project.location.clone(),
                cost_date: project
                    .settings
                    .as_ref()
                    .and_then(|s| s.cost_date.clone())
                    .unwrap_or_default(),
                budget: budget.name.clone(),
                currency: budget.currency.clone(),
                code: entry.code.unwrap_or_default(),
                sub_budgets,
                names,
                definition,
                result,
            },
            &path,
        )
    })
    .await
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
        let mut store = Store::open(database)?;
        let (budget, resources) = budget_context(&store, &budget_id, expected_revision)?;
        let previous =
            store.load_extension::<Vec<FormulaEntry>>(&budget_id, FEATURE, expected_revision)?;
        for entry in &entries {
            // Un borrador anterior desactualizado no impide guardar otra fórmula.
            if previous.as_ref().is_some_and(|old| {
                old.data
                    .iter()
                    .any(|e| e.id == entry.id && e.definition == entry.definition)
            }) {
                continue;
            }
            validate_scope(&budget, entry)?;
            let def = &entry.definition;
            // Se pueden guardar borradores sin alcance o sin insumos todavía.
            if !def.groups.is_empty() || !def.monomials.is_empty() {
                powerchost_formula::preview_formula(&budget, &resources, def)
                    .map_err(|err| format!("{}: {err}", def.name))?;
            }
        }
        let version = store.save_extension(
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
