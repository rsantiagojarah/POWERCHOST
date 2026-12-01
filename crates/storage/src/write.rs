mod budget;

use powerchost_domain::{Project, Workspace};
use rusqlite::{params, Connection};

use crate::project_data;
use crate::tags::SqlTag;

pub(crate) use budget::{insert_analysis, insert_budget};

pub(crate) fn replace_workspace(
    connection: &Connection,
    workspace: &Workspace,
) -> rusqlite::Result<()> {
    connection.execute_batch(
        "DELETE FROM measurements;
         DELETE FROM nodes;
         DELETE FROM components;
         DELETE FROM analyses;
         DELETE FROM prices;
         DELETE FROM sub_budgets;
         DELETE FROM budgets;
         DELETE FROM projects;
         DELETE FROM resources;
         DELETE FROM folders;",
    )?;

    let mut folder_statement = connection.prepare_cached(
        "INSERT INTO folders (id, name, parent_id, position) VALUES (?1, ?2, ?3, ?4)",
    )?;
    for (position, folder) in workspace.folders.iter().enumerate() {
        folder_statement.execute(params![
            folder.id,
            folder.name,
            folder.parent_id,
            ordinal(position)?
        ])?;
    }

    let mut resource_statement = connection.prepare_cached(
        "INSERT INTO resources (id, code, name, unit, kind, unified_index, position)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
    )?;
    for (position, resource) in workspace.resources.iter().enumerate() {
        resource_statement.execute(params![
            resource.id,
            resource.code,
            resource.name,
            resource.unit,
            resource.kind.tag(),
            resource.unified_index,
            ordinal(position)?,
        ])?;
    }

    for (position, project) in workspace.projects.iter().enumerate() {
        insert_project(connection, project, position)?;
    }
    project_data::write_catalogs(connection, &workspace.catalogs)?;

    Ok(())
}

pub(crate) fn insert_project(
    connection: &Connection,
    project: &Project,
    position: usize,
) -> rusqlite::Result<()> {
    connection
        .prepare_cached(
            "INSERT INTO projects (id, name, client, location, folder_id, position, settings)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        )?
        .execute(params![
            project.id,
            project.name,
            project.client,
            project.location,
            project.folder_id,
            ordinal(position)?,
            project
                .settings
                .as_ref()
                .map(project_data::encode)
                .transpose()?,
        ])?;
    for (position, budget) in project.budgets.iter().enumerate() {
        insert_budget(connection, &project.id, budget, position)?;
    }
    Ok(())
}

fn ordinal(position: usize) -> rusqlite::Result<i64> {
    i64::try_from(position)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(Box::new(error)))
}
