use std::collections::HashMap;

use powerchost_domain::{Project, ProjectCatalogs, ProjectSettings, Workspace};
use rusqlite::{types::Type, Connection, Row};
use serde::{de::DeserializeOwned, Serialize};

pub(crate) fn catalogs(connection: &Connection) -> rusqlite::Result<ProjectCatalogs> {
    connection.query_row(
        "SELECT payload FROM project_catalogs WHERE singleton = 1",
        [],
        |row| decode(&row.get::<_, String>(0)?, 0),
    )
}

pub(crate) fn write_catalogs(
    connection: &Connection,
    catalogs: &ProjectCatalogs,
) -> rusqlite::Result<()> {
    connection.execute(
        "UPDATE project_catalogs SET payload = ?1 WHERE singleton = 1",
        [encode(catalogs)?],
    )?;
    Ok(())
}

pub(crate) fn settings(row: &Row<'_>, index: usize) -> rusqlite::Result<Option<ProjectSettings>> {
    row.get::<_, Option<String>>(index)?
        .map(|payload| decode(&payload, index))
        .transpose()
}

pub(crate) fn encode(data: &impl Serialize) -> rusqlite::Result<String> {
    serde_json::to_string(data)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(Box::new(error)))
}

fn decode<T: DeserializeOwned>(payload: &str, index: usize) -> rusqlite::Result<T> {
    serde_json::from_str(payload).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(index, Type::Text, Box::new(error))
    })
}

pub(crate) fn include_referenced_catalogs(
    saved: &mut ProjectCatalogs,
    project: &Project,
    budget_id: &str,
    draft: &ProjectCatalogs,
) -> bool {
    let currency_codes = [
        project
            .settings
            .as_ref()
            .map(|settings| settings.default_currency.as_str()),
        project
            .budgets
            .iter()
            .find(|budget| budget.id == budget_id)
            .map(|budget| budget.currency.as_str()),
    ];
    let new_currencies: Vec<_> = draft
        .currencies
        .iter()
        .filter(|entry| currency_codes.contains(&Some(entry.code.as_str())))
        .filter(|entry| {
            !saved
                .currencies
                .iter()
                .any(|existing| existing.code == entry.code)
        })
        .cloned()
        .collect();
    let currencies_changed = !new_currencies.is_empty();
    saved.currencies.extend(new_currencies);
    let Some(settings) = &project.settings else {
        return currencies_changed;
    };
    let previous_sizes = (saved.clients.len(), saved.locations.len());
    if let Some(id) = settings
        .client_id
        .as_ref()
        .filter(|id| !saved.clients.iter().any(|client| &client.id == *id))
    {
        saved.clients.extend(
            draft
                .clients
                .iter()
                .filter(|client| &client.id == id)
                .cloned(),
        );
    }
    if let Some(id) = settings
        .location_id
        .as_ref()
        .filter(|id| !saved.locations.iter().any(|location| &location.id == *id))
    {
        saved.locations.extend(
            draft
                .locations
                .iter()
                .filter(|location| &location.id == id)
                .cloned(),
        );
    }
    // The full geographic catalog is seeded only when the workspace itself is saved.
    currencies_changed || (saved.clients.len(), saved.locations.len()) != previous_sizes
}

pub(crate) fn preserve_legacy_data(
    previous: &Workspace,
    candidate: &mut Workspace,
) -> Result<(), String> {
    // Current forms keep the seeding marker even when both catalogs become empty.
    if candidate.catalogs == ProjectCatalogs::default() {
        candidate.catalogs = previous.catalogs.clone();
    }
    if candidate.catalogs.titles == Default::default() {
        candidate.catalogs.titles = previous.catalogs.titles.clone();
    }
    // Current forms always supply the built-in currencies, even when deleting custom entries.
    if candidate.catalogs.currencies.is_empty() {
        candidate.catalogs.currencies = previous.catalogs.currencies.clone();
    }
    let projects: HashMap<_, _> = previous
        .projects
        .iter()
        .map(|project| (project.id.as_str(), project))
        .collect();
    for project in &mut candidate.projects {
        if project.settings.is_some() {
            continue;
        }
        if let Some(old) = projects.get(project.id.as_str()) {
            project.settings = old.settings.clone().map(|mut settings| {
                if project.client != old.client {
                    settings.client_id = None;
                }
                if project.location != old.location {
                    settings.location_id = None;
                }
                settings
            });
        }
    }
    for currency in &previous.catalogs.currencies {
        if !candidate
            .catalogs
            .currencies
            .iter()
            .any(|entry| entry.code == currency.code)
            && candidate.projects.iter().any(|project| {
                project
                    .settings
                    .as_ref()
                    .is_some_and(|settings| settings.default_currency == currency.code)
                    || project
                        .budgets
                        .iter()
                        .any(|budget| budget.currency == currency.code)
            })
        {
            return Err(format!(
                "La moneda «{}» está en uso en una obra o revisión.",
                currency.code
            ));
        }
    }
    Ok(())
}
