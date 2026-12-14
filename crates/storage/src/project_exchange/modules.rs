use std::collections::{HashMap, HashSet};

use powerchost_domain::Project;
use rusqlite::{params, Connection};

use super::{ArchiveExtension, ProjectArchive};
use crate::database_error;

pub(super) fn validate(archive: &ProjectArchive) -> Result<(), String> {
    let mut seen = HashSet::new();
    for extension in &archive.extensions {
        if !archive
            .project
            .budgets
            .iter()
            .any(|b| b.id == extension.budget_id)
            || !matches!(extension.feature.as_str(), "formulas" | "programacion")
            || !seen.insert((&extension.budget_id, &extension.feature))
        {
            return Err(
                "El archivo contiene módulos desconocidos, duplicados o ajenos a la obra.".into(),
            );
        }
        if extension.feature == "programacion" {
            if !extension.payload.is_object() {
                return Err("La programación del archivo no es válida.".into());
            }
            if let Some(schedule) = extension.payload.get("schedule").filter(|s| !s.is_null()) {
                if schedule.get("budget_id").and_then(|v| v.as_str()) != Some(&extension.budget_id)
                {
                    return Err("La programación del archivo pertenece a otra revisión.".into());
                }
            }
        }
    }
    Ok(())
}

pub(super) fn read(
    connection: &Connection,
    project: &Project,
) -> Result<Vec<ArchiveExtension>, String> {
    let mut extensions = vec![];
    let mut statement = connection
        .prepare_cached(
            "SELECT feature, payload FROM budget_extensions WHERE budget_id = ? ORDER BY feature",
        )
        .map_err(database_error)?;
    for budget in &project.budgets {
        let rows = statement
            .query_map([&budget.id], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(database_error)?;
        for row in rows {
            let (feature, payload) = row.map_err(database_error)?;
            extensions.push(ArchiveExtension {
                budget_id: budget.id.clone(),
                feature,
                payload: serde_json::from_str(&payload)
                    .map_err(|e| format!("Datos de módulo inválidos: {e}"))?,
            });
        }
    }
    Ok(extensions)
}

pub(super) fn write(
    connection: &Connection,
    archive: &ProjectArchive,
    ids: &HashMap<String, String>,
) -> Result<(), String> {
    for extension in &archive.extensions {
        let budget_id = &ids[&extension.budget_id];
        let mut payload = extension.payload.clone();
        if extension.feature == "programacion" {
            if let Some(schedule) = payload.get_mut("schedule").filter(|s| !s.is_null()) {
                schedule["budget_id"] = budget_id.clone().into();
            }
            payload["export_token"] = serde_json::Value::Null;
        }
        connection.execute("INSERT INTO budget_extensions (budget_id, feature, version, payload) VALUES (?1, ?2, 1, ?3)",
            params![budget_id, extension.feature, serde_json::to_string(&payload).map_err(|e| e.to_string())?])
            .map_err(database_error)?;
    }
    Ok(())
}
