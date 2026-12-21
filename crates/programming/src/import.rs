use std::collections::{HashMap, HashSet};

use chrono::{Datelike, NaiveDate};
use powerchost_domain::{Budget, NodeKind};
use serde::{Deserialize, Serialize};

use crate::{document_marker, marker, Schedule, ScheduledTask, WorkDay, PROJECT_MARKER};

#[derive(Debug, Serialize)]
pub(crate) struct ImportRequest {
    pub document_marker: String,
    pub marker_prefix: &'static str,
    pub hours_per_day: Option<String>,
    pub expected: Vec<ExpectedTask>,
}

#[derive(Debug, Serialize)]
pub(crate) struct ExpectedTask {
    pub marker: String,
    pub node_id: String,
    pub code: String,
}

#[derive(Debug, Deserialize)]
pub(crate) struct ImportedProject {
    tasks: Vec<ImportedTask>,
    project_start: Option<String>,
    project_finish: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ImportedTask {
    marker: String,
    start: String,
    finish: String,
    duration_minutes: u32,
    days: Vec<WorkDay>,
}

pub(crate) fn request(budget: &Budget, export_token: &str) -> Result<ImportRequest, String> {
    let mut expected = Vec::new();
    let mut ids = HashSet::new();
    for sub in &budget.sub_budgets {
        for node in sub.nodes.iter().filter(|node| node.kind == NodeKind::Item) {
            if !ids.insert(&node.id) {
                return Err(format!(
                    "El identificador de partida {} está duplicado.",
                    node.id
                ));
            }
            expected.push(ExpectedTask {
                marker: marker(&budget.id, export_token, &node.id)?,
                node_id: node.id.clone(),
                code: node.code.clone(),
            });
        }
    }
    if expected.is_empty() {
        return Err("Agrega al menos una partida antes de obtener fechas de Project.".into());
    }
    Ok(ImportRequest {
        document_marker: document_marker(&budget.id, export_token)?,
        marker_prefix: PROJECT_MARKER,
        hours_per_day: None,
        expected,
    })
}

pub(crate) fn request_planned(budget: &Budget, token: &str) -> Result<ImportRequest, String> {
    Ok(ImportRequest {
        hours_per_day: Some(crate::export::workday_hours(budget)?.to_string()),
        ..request(budget, token)?
    })
}

pub(crate) fn reconcile(
    budget: &Budget,
    request: &ImportRequest,
    response: ImportedProject,
) -> Result<Schedule, String> {
    let mut expected = request
        .expected
        .iter()
        .map(|task| (task.marker.as_str(), task))
        .collect::<HashMap<_, _>>();
    let mut reconciled = HashMap::<String, ScheduledTask>::new();

    for task in response.tasks {
        let export = expected.remove(task.marker.as_str()).ok_or_else(|| {
            "Project devolvió una tarea duplicada o que no pertenece al presupuesto.".to_string()
        })?;
        let scheduled = schedule_task(export, task)?;
        reconciled.insert(export.node_id.clone(), scheduled);
    }

    let mut tasks = Vec::with_capacity(request.expected.len());
    for task in &request.expected {
        let scheduled = reconciled.remove(&task.node_id).ok_or_else(|| {
            format!("Falta la partida {} en el documento activo de Project. Comprueba que conservó el campo Texto30.", task.code)
        })?;
        tasks.push(scheduled);
    }
    Ok(Schedule {
        budget_id: budget.id.clone(),
        tasks,
    })
}

pub(crate) fn reconcile_planned(
    budget: &Budget,
    request: &ImportRequest,
    response: ImportedProject,
) -> Result<(Schedule, String, String), String> {
    let start = response.project_start.as_deref().and_then(iso_date);
    let finish = response.project_finish.as_deref().and_then(iso_date);
    if start
        .zip(finish)
        .is_some_and(|(start, finish)| finish < start)
    {
        return Err("El intervalo general devuelto por Project es inválido.".into());
    }
    let schedule = reconcile(budget, request, response)?;
    let start = start
        .into_iter()
        .chain(
            schedule
                .tasks
                .iter()
                .filter_map(|task| iso_date(&task.start)),
        )
        .min()
        .ok_or("Project no devolvió una fecha de inicio válida.")?;
    let finish = finish
        .into_iter()
        .chain(
            schedule
                .tasks
                .iter()
                .filter_map(|task| iso_date(&task.finish)),
        )
        .max()
        .ok_or("Project no devolvió una fecha de término válida.")?;
    Ok((schedule, start.to_string(), finish.to_string()))
}

fn schedule_task(expected: &ExpectedTask, task: ImportedTask) -> Result<ScheduledTask, String> {
    let invalid = |reason: &str| {
        format!(
            "La partida {} no se puede importar. {reason}",
            expected.code
        )
    };
    let start = iso_date(&task.start).ok_or_else(|| invalid("Fecha de inicio inválida."))?;
    let finish = iso_date(&task.finish).ok_or_else(|| invalid("Fecha de fin inválida."))?;
    if finish < start || (task.duration_minutes == 0 && start != finish) {
        return Err(invalid(
            "El intervalo y la duración devueltos por Project no coinciden.",
        ));
    }

    let mut total = 0_u64;
    let mut previous = None;
    for day in &task.days {
        let date = iso_date(&day.date).ok_or_else(|| invalid("Fecha de trabajo inválida."))?;
        if !(start..=finish).contains(&date)
            || previous.is_some_and(|prior| prior >= date)
            || !(1..=1440).contains(&day.minutes)
        {
            return Err(invalid(
                "Los días laborables tienen datos duplicados, desordenados o fuera del intervalo.",
            ));
        }
        previous = Some(date);
        total += u64::from(day.minutes);
    }
    if total != u64::from(task.duration_minutes) {
        return Err(invalid(
            "Los minutos laborables no coinciden con la duración de Project.",
        ));
    }
    Ok(ScheduledTask {
        node_id: expected.node_id.clone(),
        start: task.start,
        finish: task.finish,
        duration_minutes: task.duration_minutes,
        days: task.days,
    })
}

/// Checks a stored schedule against its original item set, even when that basis is now stale.
pub fn validate_schedule(schedule: &Schedule, expected_ids: &[String]) -> Result<(), String> {
    let expected: HashSet<_> = expected_ids.iter().map(String::as_str).collect();
    if expected.is_empty() || expected.len() != expected_ids.len() || expected.contains("") {
        return Err("La base de programación necesita partidas con identificadores únicos.".into());
    }
    let mut seen = HashSet::new();
    for task in &schedule.tasks {
        if !expected.contains(task.node_id.as_str()) || !seen.insert(task.node_id.as_str()) {
            return Err("La programación contiene partidas ajenas o duplicadas.".into());
        }
        schedule_task(
            &ExpectedTask {
                marker: String::new(),
                node_id: task.node_id.clone(),
                code: task.node_id.clone(),
            },
            ImportedTask {
                marker: String::new(),
                start: task.start.clone(),
                finish: task.finish.clone(),
                duration_minutes: task.duration_minutes,
                days: task.days.clone(),
            },
        )?;
    }
    if seen.len() != expected.len() {
        return Err("La programación no incluye todas las partidas de su base guardada.".into());
    }
    Ok(())
}

pub fn validate_horizon(schedule: &Schedule, start: &str, finish: &str) -> Result<(), String> {
    if iso_date(start).is_none()
        || iso_date(finish).is_none()
        || start > finish
        || schedule
            .tasks
            .iter()
            .any(|task| task.start.as_str() < start || task.finish.as_str() > finish)
    {
        return Err("El intervalo de programación no contiene las fechas de las partidas.".into());
    }
    Ok(())
}

fn iso_date(value: &str) -> Option<NaiveDate> {
    if value.len() != 10 {
        return None;
    }
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .ok()
        .filter(|date| date.year() > 0 && date.to_string() == value)
}
