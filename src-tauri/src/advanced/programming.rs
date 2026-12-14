use std::{collections::HashMap, path::Path};
pub(crate) mod archive;
use powerchost_calendar::{calculate_calendar, Calendar, CalendarOptions};
use powerchost_domain::{calculate_budget, Budget, BudgetTotals, NodeKind};
use powerchost_programming::{export_to_project, import_from_project, Schedule};
use powerchost_storage::{Extension, Store};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use super::budget_context;
use crate::commands::{background, AppState};

const FEATURE: &str = "programacion";

#[derive(Deserialize, Serialize)]
struct Programming {
    basis: Basis,
    #[serde(default)]
    export_token: Option<String>,
    schedule: Option<Schedule>,
}

#[derive(Deserialize, PartialEq, Serialize)]
struct Basis {
    workday_hours: String,
    items: Vec<PlannedItem>,
}

#[derive(Deserialize, PartialEq, Serialize)]
struct PlannedItem {
    id: String,
    quantity: String,
    productivity: Option<String>,
}

fn basis(budget: &Budget, totals: &BudgetTotals) -> Result<Basis, String> {
    let calculated: HashMap<_, _> = totals
        .nodes
        .iter()
        .map(|total| (total.id.as_str(), total))
        .collect();
    let analyses: HashMap<_, _> = budget
        .analyses
        .iter()
        .map(|apu| (apu.id.as_str(), apu))
        .collect();
    let mut items = Vec::new();
    for node in budget
        .sub_budgets
        .iter()
        .flat_map(|sub| &sub.nodes)
        .filter(|node| node.kind == NodeKind::Item)
    {
        let value = calculated
            .get(node.id.as_str())
            .ok_or("Falta el cálculo de una partida.")?;
        items.push(PlannedItem {
            id: node.id.clone(),
            quantity: value.quantity.clone(),
            productivity: node
                .analysis_id
                .as_deref()
                .and_then(|id| analyses.get(id))
                .map(|apu| apu.productivity.clone()),
        });
    }
    items.sort_by(|left, right| left.id.cmp(&right.id));
    Ok(Basis {
        workday_hours: budget.workday_hours.clone(),
        items,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn export_project_schedule(
    app: AppHandle,
    budget_id: String,
    expected_revision: u64,
) -> Result<(), String> {
    background(move || {
        let state = app.state::<AppState>();
        let mut pending = state
            .project_session
            .lock()
            .map_err(|_| "No se pudo acceder a la sesión de Project.")?;
        let mut store = Store::open(&state.database)?;
        let (budget, resources) = budget_context(&store, &budget_id, expected_revision)?;
        let previous: Option<Extension<Programming>> =
            store.load_extension(&budget_id, FEATURE, expected_revision)?;
        let totals = calculate_budget(&budget, &resources)?;
        let token = uuid::Uuid::new_v4().to_string();
        let data = Programming {
            basis: basis(&budget, &totals)?,
            export_token: Some(token.clone()),
            schedule: None,
        };
        let session = export_to_project(&budget, &totals, &token)?;
        store.save_extension(
            &budget_id,
            FEATURE,
            expected_revision,
            previous.map_or(0, |value| value.version),
            &data,
        )?;
        *pending = Some((token, session));
        Ok(())
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn import_project_schedule(
    app: AppHandle,
    budget_id: String,
    expected_revision: u64,
) -> Result<Schedule, String> {
    background(move || {
        let state = app.state::<AppState>();
        let mut pending = state
            .project_session
            .lock()
            .map_err(|_| "No se pudo acceder a la sesión de Project.")?;
        let mut store = Store::open(&state.database)?;
        let (budget, resources) = budget_context(&store, &budget_id, expected_revision)?;
        let totals = calculate_budget(&budget, &resources)?;
        let mut stored = load_programming(&store, &budget, &totals, expected_revision)?;
        let token = stored
            .data
            .export_token
            .as_deref()
            .ok_or("Exporta este presupuesto a Project nuevamente.")?;
        let session = pending
            .as_mut()
            .filter(|(key, _)| key == token)
            .map(|(_, session)| session);
        let schedule = import_from_project(&budget, token, session)?;
        stored.data.schedule = Some(schedule.clone());
        store.save_extension(
            &budget_id,
            FEATURE,
            expected_revision,
            stored.version,
            &stored.data,
        )?;
        Ok(schedule)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn load_project_schedule(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
) -> Result<Option<Schedule>, String> {
    let database = state.database.clone();
    background(move || {
        let store = Store::open(database)?;
        let stored: Option<Extension<Programming>> =
            store.load_extension(&budget_id, FEATURE, expected_revision)?;
        let Some(Programming {
            basis: exported,
            schedule: Some(schedule),
            ..
        }) = stored.map(|value| value.data)
        else {
            return Ok(None);
        };
        let (budget, resources) = budget_context(&store, &budget_id, expected_revision)?;
        let totals = calculate_budget(&budget, &resources)?;
        Ok((exported == basis(&budget, &totals)?).then_some(schedule))
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_calendar(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    options: CalendarOptions,
) -> Result<Calendar, String> {
    let database = state.database.clone();
    background(move || {
        report(
            &Store::open(database)?,
            &budget_id,
            expected_revision,
            &options,
        )
        .map(|(_, _, result)| result)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn export_calendar(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    options: CalendarOptions,
    path: String,
) -> Result<(), String> {
    let database = state.database.clone();
    background(move || {
        let (name, currency, result) = report(
            &Store::open(database)?,
            &budget_id,
            expected_revision,
            &options,
        )?;
        powerchost_reports::export_calendar(&result, &name, &currency, Path::new(&path))
    })
    .await
}

fn load_programming(
    store: &Store,
    budget: &Budget,
    totals: &BudgetTotals,
    revision: u64,
) -> Result<Extension<Programming>, String> {
    let stored: Extension<Programming> = store
        .load_extension(&budget.id, FEATURE, revision)?
        .ok_or("Exporta este presupuesto a Project para iniciar la programación.")?;
    if stored.data.basis != basis(budget, totals)? {
        return Err("Los metrados, rendimientos o jornada cambiaron. Exporta el presupuesto a Project nuevamente.".into());
    }
    Ok(stored)
}

fn report(
    store: &Store,
    budget_id: &str,
    revision: u64,
    options: &CalendarOptions,
) -> Result<(String, String, Calendar), String> {
    let (budget, resources) = budget_context(store, budget_id, revision)?;
    let totals = calculate_budget(&budget, &resources)?;
    let stored = load_programming(store, &budget, &totals, revision)?;
    let schedule = stored
        .data
        .schedule
        .ok_or("Obtén las fechas del cronograma desde Project.")?;
    let result = calculate_calendar(&budget, &totals, &schedule, options)?;
    Ok((budget.name, budget.currency, result))
}

#[cfg(test)]
mod tests;
