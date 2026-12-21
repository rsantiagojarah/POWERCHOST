mod costs;
mod tree;

use std::{collections::HashMap, hash::Hash};

use powerchost_domain::{Budget, Folder, Footer, Project, Resource, Workspace};
use rusqlite::{Connection, Row};

use crate::project_data;
use crate::read_unsigned;
use crate::tags::read_tag;

pub(crate) fn workspace(connection: &Connection) -> rusqlite::Result<Workspace> {
    let folders = collect_rows(
        connection,
        "SELECT id, name, parent_id FROM folders ORDER BY position",
        |row| {
            Ok(Folder {
                id: row.get(0)?,
                name: row.get(1)?,
                parent_id: row.get(2)?,
            })
        },
    )?;
    let resources = collect_rows(
        connection,
        "SELECT id, code, name, unit, kind, unified_index FROM resources ORDER BY position",
        |row| {
            Ok(Resource {
                id: row.get(0)?,
                code: row.get(1)?,
                name: row.get(2)?,
                unit: row.get(3)?,
                kind: read_tag(row, 4)?,
                unified_index: row.get(5)?,
            })
        },
    )?;
    let mut budgets = read_budgets(connection)?;
    let projects = collect_rows(
        connection,
        "SELECT p.id, p.name, p.client, p.location, p.folder_id, g.group_number, p.settings
         FROM projects p LEFT JOIN analysis_groups g ON g.project_id = p.id ORDER BY p.position",
        |row| {
            let id: String = row.get(0)?;
            Ok(Project {
                budgets: budgets.remove(&id).unwrap_or_default(),
                id,
                name: row.get(1)?,
                client: row.get(2)?,
                location: row.get(3)?,
                folder_id: row.get(4)?,
                group_number: Some(read_unsigned(row, 5)?),
                settings: project_data::settings(row, 6)?,
            })
        },
    )?;
    Ok(Workspace {
        folders,
        projects,
        resources,
        catalogs: project_data::catalogs(connection)?,
    })
}

fn read_budgets(connection: &Connection) -> rusqlite::Result<HashMap<String, Vec<Budget>>> {
    let mut sub_budgets = tree::read_sub_budgets(connection)?;
    let mut prices = costs::read_prices(connection)?;
    let mut analyses = costs::read_analyses(connection)?;
    let rows = collect_rows(
        connection,
        "SELECT id, project_id, name, currency, status, workday_hours, overhead_percent,
            profit_percent, tax_percent, direct_administration, consecutive_items, footer_json
         FROM budgets ORDER BY project_id, position",
        |row| {
            let id: String = row.get(0)?;
            let budget = Budget {
                sub_budgets: sub_budgets.remove(&id).unwrap_or_default(),
                prices: prices.remove(&id).unwrap_or_default(),
                analyses: analyses.remove(&id).unwrap_or_default(),
                id,
                name: row.get(2)?,
                currency: row.get(3)?,
                status: read_tag(row, 4)?,
                workday_hours: row.get(5)?,
                direct_administration: row.get(9)?,
                consecutive_items: row.get(10)?,
                footer: read_footer(row)?,
            };
            Ok((row.get(1)?, budget))
        },
    )?;
    Ok(group_rows(rows))
}

fn read_footer(row: &Row<'_>) -> rusqlite::Result<Footer> {
    let mut footer = Footer::classic(
        &row.get::<_, String>(6)?,
        &row.get::<_, String>(7)?,
        &row.get::<_, String>(8)?,
    );
    if let Some(json) = row.get::<_, Option<String>>(11)? {
        footer = serde_json::from_str(&json).map_err(|error| {
            rusqlite::Error::FromSqlConversionFailure(
                11,
                rusqlite::types::Type::Text,
                Box::new(error),
            )
        })?;
    }
    Ok(footer)
}

fn collect_rows<T>(
    connection: &Connection,
    sql: &str,
    mapper: impl FnMut(&Row<'_>) -> rusqlite::Result<T>,
) -> rusqlite::Result<Vec<T>> {
    let mut statement = connection.prepare_cached(sql)?;
    let rows = statement.query_map([], mapper)?;
    rows.collect()
}

fn group_rows<K: Eq + Hash, V>(rows: Vec<(K, V)>) -> HashMap<K, Vec<V>> {
    let mut groups = HashMap::<K, Vec<V>>::new();
    for (key, value) in rows {
        groups.entry(key).or_default().push(value);
    }
    groups
}
