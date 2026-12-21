use powerchost_domain::{Analysis, Budget, Node, SubBudget};
use rusqlite::{params, Connection};

use super::ordinal;
use crate::tags::SqlTag;

pub(crate) fn insert_budget(
    connection: &Connection,
    project_id: &str,
    budget: &Budget,
    position: usize,
) -> rusqlite::Result<()> {
    connection
        .prepare_cached(
            "INSERT INTO budgets (id, project_id, name, currency, status, workday_hours,
            overhead_percent, profit_percent, tax_percent, position, direct_administration,
            consecutive_items, footer_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        )?
        .execute(params![
            budget.id,
            project_id,
            budget.name,
            budget.currency,
            budget.status.tag(),
            budget.workday_hours,
            budget.footer.overhead_percent,
            budget.footer.profit_percent,
            budget.footer.tax_percent,
            ordinal(position)?,
            budget.direct_administration,
            budget.consecutive_items,
            footer_json(budget)?,
        ])?;
    insert_cost_data(connection, budget)?;
    insert_sub_budgets(connection, budget)
}

fn insert_cost_data(connection: &Connection, budget: &Budget) -> rusqlite::Result<()> {
    let mut prices = connection.prepare_cached(
        "INSERT INTO prices (budget_id, resource_id, amount, position) VALUES (?1, ?2, ?3, ?4)",
    )?;
    for (position, price) in budget.prices.iter().enumerate() {
        prices.execute(params![
            budget.id,
            price.resource_id,
            price.amount,
            ordinal(position)?
        ])?;
    }

    for (position, analysis) in budget.analyses.iter().enumerate() {
        insert_analysis(connection, &budget.id, analysis, position)?;
    }
    Ok(())
}

pub(crate) fn insert_analysis(
    connection: &Connection,
    budget_id: &str,
    analysis: &Analysis,
    position: usize,
) -> rusqlite::Result<()> {
    connection
        .prepare_cached(
            "INSERT INTO analyses (budget_id, id, name, unit, productivity, position,
            own_code, origin_project_id, origin_analysis_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        )?
        .execute(params![
            budget_id,
            analysis.id,
            analysis.name,
            analysis.unit,
            analysis.productivity,
            ordinal(position)?,
            analysis.own_code,
            analysis.origin.as_ref().map(|origin| &origin.project_id),
            analysis.origin.as_ref().map(|origin| &origin.analysis_id),
        ])?;
    let mut components = connection.prepare_cached(
        "INSERT INTO components (budget_id, analysis_id, id, resource_id, mode, factor, position, sub_analysis_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
    )?;
    for (position, component) in analysis.components.iter().enumerate() {
        components.execute(params![
            budget_id,
            analysis.id,
            component.id,
            (!component.resource_id.is_empty()).then_some(&component.resource_id),
            component.mode.tag(),
            component.factor,
            ordinal(position)?,
            component.sub_analysis_id,
        ])?;
    }
    Ok(())
}

fn insert_sub_budgets(connection: &Connection, budget: &Budget) -> rusqlite::Result<()> {
    let mut subs = connection.prepare_cached(
        "INSERT INTO sub_budgets (budget_id, id, name, position) VALUES (?1, ?2, ?3, ?4)",
    )?;
    let mut nodes = connection.prepare_cached(
        "INSERT INTO nodes (budget_id, sub_budget_id, id, parent_id, kind, code, name, unit,
            quantity, analysis_id, position)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )?;
    let mut measurements = connection.prepare_cached(
        "INSERT INTO measurements (budget_id, node_id, id, name, kind, count, length, width,
            height, weight_per_meter, position)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )?;
    for (position, sub) in budget.sub_budgets.iter().enumerate() {
        subs.execute(params![budget.id, sub.id, sub.name, ordinal(position)?])?;
        for (position, node) in sub.nodes.iter().enumerate() {
            insert_node(&mut nodes, &budget.id, sub, node, position)?;
            for (position, measurement) in node.measurements.iter().enumerate() {
                measurements.execute(params![
                    budget.id,
                    node.id,
                    measurement.id,
                    measurement.name,
                    measurement.kind.tag(),
                    measurement.count,
                    measurement.length,
                    measurement.width,
                    measurement.height,
                    measurement.weight_per_meter,
                    ordinal(position)?,
                ])?;
            }
        }
    }
    Ok(())
}

fn insert_node(
    statement: &mut rusqlite::Statement<'_>,
    budget_id: &str,
    sub: &SubBudget,
    node: &Node,
    position: usize,
) -> rusqlite::Result<()> {
    statement.execute(params![
        budget_id,
        sub.id,
        node.id,
        node.parent_id,
        node.kind.tag(),
        node.code,
        node.name,
        node.unit,
        node.quantity,
        node.analysis_id,
        ordinal(position)?,
    ])?;
    Ok(())
}

fn footer_json(budget: &Budget) -> rusqlite::Result<String> {
    serde_json::to_string(&budget.footer)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(Box::new(error)))
}
