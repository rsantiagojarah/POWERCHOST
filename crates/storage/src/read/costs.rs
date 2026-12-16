use std::collections::HashMap;

use powerchost_domain::{Analysis, AnalysisOrigin, Component, Price};
use rusqlite::Connection;

use super::{collect_rows, group_rows};
use crate::read_unsigned;
use crate::tags::read_tag;

pub(super) fn read_prices(
    connection: &Connection,
) -> rusqlite::Result<HashMap<String, Vec<Price>>> {
    let rows = collect_rows(
        connection,
        "SELECT budget_id, resource_id, amount FROM prices ORDER BY budget_id, position",
        |row| {
            Ok((
                row.get(0)?,
                Price {
                    resource_id: row.get(1)?,
                    amount: row.get(2)?,
                },
            ))
        },
    )?;
    Ok(group_rows(rows))
}

pub(super) fn read_analyses(
    connection: &Connection,
) -> rusqlite::Result<HashMap<String, Vec<Analysis>>> {
    let components = collect_rows(
        connection,
        "SELECT budget_id, analysis_id, id, resource_id, mode, factor, sub_analysis_id FROM components
         ORDER BY budget_id, analysis_id, position",
        |row| {
            Ok((
                (row.get(0)?, row.get(1)?),
                Component {
                    id: row.get(2)?,
                    resource_id: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                    sub_analysis_id: row.get(6)?,
                    mode: read_tag(row, 4)?,
                    factor: row.get(5)?,
                },
            ))
        },
    )?;
    let mut components = group_rows(components);
    let rows = collect_rows(
        connection,
        "SELECT a.budget_id, a.id, a.name, a.unit, a.productivity, c.code, a.own_code,
            a.origin_project_id, a.origin_analysis_id
         FROM analyses a JOIN budgets b ON b.id = a.budget_id
         LEFT JOIN analysis_codes c ON c.project_id = b.project_id AND c.analysis_id = a.id
         ORDER BY a.budget_id, a.position",
        |row| {
            let budget_id: String = row.get(0)?;
            let id: String = row.get(1)?;
            let component_rows = components
                .remove(&(budget_id.clone(), id.clone()))
                .unwrap_or_default();
            let origin = match row.get::<_, Option<String>>(7)? {
                Some(project_id) => Some(AnalysisOrigin {
                    project_id,
                    analysis_id: row.get(8)?,
                }),
                None => None,
            };
            Ok((
                budget_id,
                Analysis {
                    id,
                    name: row.get(2)?,
                    unit: row.get(3)?,
                    productivity: row.get(4)?,
                    components: component_rows,
                    code: Some(read_unsigned(row, 5)?),
                    own_code: row.get(6)?,
                    origin,
                },
            ))
        },
    )?;
    Ok(group_rows(rows))
}
