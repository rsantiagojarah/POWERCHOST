use std::collections::HashMap;

use powerchost_domain::{Measurement, Node, SubBudget};
use rusqlite::Connection;

use super::{collect_rows, group_rows};
use crate::tags::read_tag;

pub(super) fn read_sub_budgets(
    connection: &Connection,
) -> rusqlite::Result<HashMap<String, Vec<SubBudget>>> {
    let mut nodes = read_nodes(connection)?;
    let rows = collect_rows(
        connection,
        "SELECT budget_id, id, name FROM sub_budgets ORDER BY budget_id, position",
        |row| {
            let budget_id: String = row.get(0)?;
            let id: String = row.get(1)?;
            let node_rows = nodes
                .remove(&(budget_id.clone(), id.clone()))
                .unwrap_or_default();
            Ok((
                budget_id,
                SubBudget {
                    id,
                    name: row.get(2)?,
                    nodes: node_rows,
                },
            ))
        },
    )?;
    Ok(group_rows(rows))
}

type NodesBySubBudget = HashMap<(String, String), Vec<Node>>;

fn read_nodes(connection: &Connection) -> rusqlite::Result<NodesBySubBudget> {
    let measurements = collect_rows(
        connection,
        "SELECT budget_id, node_id, id, name, kind, count, length, width, height,
            weight_per_meter FROM measurements ORDER BY budget_id, node_id, position",
        |row| {
            Ok((
                (row.get(0)?, row.get(1)?),
                Measurement {
                    id: row.get(2)?,
                    name: row.get(3)?,
                    kind: read_tag(row, 4)?,
                    count: row.get(5)?,
                    length: row.get(6)?,
                    width: row.get(7)?,
                    height: row.get(8)?,
                    weight_per_meter: row.get(9)?,
                },
            ))
        },
    )?;
    let mut measurements = group_rows(measurements);
    let rows = collect_rows(
        connection,
        "SELECT budget_id, sub_budget_id, id, parent_id, kind, code, name, unit, quantity,
            analysis_id FROM nodes ORDER BY budget_id, sub_budget_id, position",
        |row| {
            let budget_id: String = row.get(0)?;
            let id: String = row.get(2)?;
            let detail = measurements
                .remove(&(budget_id.clone(), id.clone()))
                .unwrap_or_default();
            Ok((
                (budget_id, row.get(1)?),
                Node {
                    id,
                    parent_id: row.get(3)?,
                    kind: read_tag(row, 4)?,
                    code: row.get(5)?,
                    name: row.get(6)?,
                    unit: row.get(7)?,
                    quantity: row.get(8)?,
                    analysis_id: row.get(9)?,
                    measurements: detail,
                },
            ))
        },
    )?;
    Ok(group_rows(rows))
}
