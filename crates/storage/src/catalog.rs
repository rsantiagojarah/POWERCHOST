use std::collections::HashSet;

use powerchost_domain::{Analysis, Budget, Workspace};
use rusqlite::{params, Connection, OptionalExtension};

use crate::{database_error, read_unsigned};

pub(crate) fn normalize(connection: &Connection, workspace: &mut Workspace) -> Result<(), String> {
    for project in &mut workspace.projects {
        project.group_number = Some(group_number(connection, &project.id).map_err(database_error)?);
        for budget in &mut project.budgets {
            validate_origins(budget, &project.id)?;
            for analysis in &mut budget.analyses {
                analysis.code = Some(
                    analysis_code(connection, &project.id, &analysis.id).map_err(database_error)?,
                );
            }
        }
    }
    Ok(())
}

pub(crate) fn group_number(connection: &Connection, project_id: &str) -> rusqlite::Result<u64> {
    let existing = connection
        .prepare_cached("SELECT group_number FROM analysis_groups WHERE project_id = ?")?
        .query_row([project_id], |row| read_unsigned(row, 0))
        .optional()?;
    match existing {
        Some(number) => Ok(number),
        None => connection
            .prepare_cached(
                "INSERT INTO analysis_groups (project_id) VALUES (?) RETURNING group_number",
            )?
            .query_row([project_id], |row| read_unsigned(row, 0)),
    }
}

pub(crate) fn analysis_code(
    connection: &Connection,
    project_id: &str,
    analysis_id: &str,
) -> rusqlite::Result<u64> {
    let existing = connection
        .prepare_cached("SELECT code FROM analysis_codes WHERE project_id = ? AND analysis_id = ?")?
        .query_row(params![project_id, analysis_id], |row| {
            read_unsigned(row, 0)
        })
        .optional()?;
    match existing {
        Some(number) => Ok(number),
        None => connection
            .prepare_cached(
                "INSERT INTO analysis_codes (project_id, analysis_id) VALUES (?, ?) RETURNING code",
            )?
            .query_row(params![project_id, analysis_id], |row| {
                read_unsigned(row, 0)
            }),
    }
}

pub(crate) fn validate_origins(budget: &Budget, project_id: &str) -> Result<(), String> {
    let mut origins = HashSet::new();
    for analysis in &budget.analyses {
        validate_origin(analysis, project_id)?;
        if let Some(origin) = &analysis.origin {
            if !origins.insert(origin) {
                return Err(format!(
                    "La revisión «{}» ya tiene una copia de ese análisis de origen.",
                    budget.name
                ));
            }
        }
    }
    Ok(())
}

pub(crate) fn validate_origin(analysis: &Analysis, project_id: &str) -> Result<(), String> {
    if let Some(origin) = &analysis.origin {
        if origin.project_id.trim().is_empty()
            || origin.analysis_id.trim().is_empty()
            || (origin.project_id == project_id && origin.analysis_id == analysis.id)
        {
            return Err("El origen del análisis no es válido.".into());
        }
    }
    Ok(())
}
