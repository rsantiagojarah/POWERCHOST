use std::{
    collections::{HashMap, HashSet},
    str::FromStr,
};

use powerchost_domain::{Budget, BudgetTotals, Node, NodeKind, SubBudget};
use rust_decimal::{prelude::ToPrimitive, Decimal, RoundingStrategy};
use serde::Serialize;

use crate::{document_marker, marker, planned_time, PROJECT_MARKER};

#[derive(Debug, Serialize)]
pub(crate) struct ExportRequest {
    pub document_marker: String,
    pub marker_prefix: &'static str,
    pub hours_per_day: String,
    pub currency: String,
    pub format_bars: bool,
    pub rows: Vec<ExportRow>,
}

#[derive(Debug, Serialize)]
pub(crate) struct ExportRow {
    pub name: String,
    pub code: String,
    pub depth: u16,
    pub marker: Option<String>,
    pub duration_minutes: Option<u32>,
    pub duration_days: Option<u32>,
    pub partial: Option<String>,
}

pub(crate) fn request(
    budget: &Budget,
    totals: &BudgetTotals,
    export_token: &str,
) -> Result<ExportRequest, String> {
    request_planned(budget, totals, export_token, &HashMap::new(), true)
}

pub(crate) fn request_planned(
    budget: &Budget,
    totals: &BudgetTotals,
    export_token: &str,
    crews: &HashMap<String, u32>,
    format_bars: bool,
) -> Result<ExportRequest, String> {
    let hours = workday_hours(budget)?;
    let quantities = totals.nodes.iter().map(|node| (&node.id, node)).collect();
    let productivity = budget
        .analyses
        .iter()
        .map(|analysis| (&analysis.id, &analysis.productivity))
        .collect();
    let durations = Durations {
        quantities,
        productivity,
    };
    let mut rows = vec![
        summary(budget.name.clone(), String::new(), 1),
        milestone("Inicio de Obra"),
    ];
    let mut exported_nodes = HashSet::new();
    let minutes_per_day = hours * Decimal::from(60);

    for sub in &budget.sub_budgets {
        if sub.nodes.is_empty() {
            continue;
        }
        rows.push(summary(sub.name.clone(), String::new(), 2));
        for (node, depth, has_children) in tree_order(sub)? {
            if !exported_nodes.insert(&node.id) {
                return Err(format!(
                    "El identificador de partida {} está duplicado.",
                    node.id
                ));
            }
            let name = node.name.clone();
            if node.kind == NodeKind::Title {
                rows.push(ExportRow {
                    duration_minutes: (!has_children).then_some(0),
                    ..summary(name, node.code.clone(), depth)
                });
            } else {
                let days = durations.days(node, crews.get(&node.id).copied().unwrap_or(1))?;
                let minutes = (Decimal::from(days) * minutes_per_day)
                    .round_dp_with_strategy(0, RoundingStrategy::MidpointAwayFromZero)
                    .to_u32()
                    .filter(|minutes| {
                        (days == 0 || *minutes > 0) && i32::try_from(*minutes).is_ok()
                    })
                    .ok_or_else(|| {
                        format!(
                            "La duración de la partida {} está fuera del rango de Project.",
                            node.code
                        )
                    })?;
                rows.push(ExportRow {
                    name,
                    code: node.code.clone(),
                    depth,
                    marker: Some(marker(&budget.id, export_token, &node.id)?),
                    duration_minutes: Some(minutes),
                    duration_days: Some(days),
                    partial: Some(durations.quantities[&node.id].partial.clone()),
                });
            }
        }
    }

    if rows.iter().all(|row| row.marker.is_none()) {
        return Err("Agrega al menos una partida antes de exportar a Project.".into());
    }
    rows.push(milestone("Termino de Obra"));
    Ok(ExportRequest {
        document_marker: document_marker(&budget.id, export_token)?,
        marker_prefix: PROJECT_MARKER,
        hours_per_day: hours.to_string(),
        currency: budget.currency.clone(),
        format_bars,
        rows,
    })
}

struct Durations<'a> {
    quantities: HashMap<&'a String, &'a powerchost_domain::NodeTotals>,
    productivity: HashMap<&'a String, &'a String>,
}

impl Durations<'_> {
    fn days(&self, node: &Node, crews: u32) -> Result<u32, String> {
        let amount = self.quantities.get(&node.id).ok_or_else(|| {
            format!(
                "No se encontró el metrado calculado de la partida {}.",
                node.code
            )
        })?;
        let productivity = node
            .analysis_id
            .as_ref()
            .and_then(|id| self.productivity.get(id))
            .map_or("", |value| value.as_str());
        planned_time(&amount.quantity, productivity, crews)
            .map(|(_, days)| days)
            .map_err(|error| format!("Partida {}. {error}", node.code))
    }
}

pub(crate) fn workday_hours(budget: &Budget) -> Result<Decimal, String> {
    Decimal::from_str(&budget.workday_hours)
        .ok()
        .filter(|number| *number > Decimal::ZERO && *number <= Decimal::from(24))
        .ok_or_else(|| "Ingresa una jornada laboral positiva de hasta 24 horas.".into())
}

fn summary(name: String, code: String, depth: u16) -> ExportRow {
    ExportRow {
        name,
        code,
        depth,
        marker: None,
        duration_minutes: None,
        duration_days: None,
        partial: None,
    }
}

fn milestone(name: &str) -> ExportRow {
    ExportRow {
        duration_minutes: Some(0),
        ..summary(name.into(), String::new(), 2)
    }
}

fn tree_order(sub: &SubBudget) -> Result<Vec<(&Node, u16, bool)>, String> {
    let mut nodes = HashMap::new();
    let mut children = HashMap::<Option<&str>, Vec<&Node>>::new();
    for node in &sub.nodes {
        if nodes.insert(node.id.as_str(), node).is_some() {
            return Err(format!(
                "El identificador de partida {} está duplicado.",
                node.id
            ));
        }
        children
            .entry(node.parent_id.as_deref())
            .or_default()
            .push(node);
    }
    for parent_id in children.keys().flatten() {
        if !nodes
            .get(parent_id)
            .is_some_and(|node| node.kind == NodeKind::Title)
        {
            return Err(format!(
                "La jerarquía de {} contiene un padre inválido.",
                sub.name
            ));
        }
    }

    let mut pending = Vec::new();
    if let Some(roots) = children.get(&None) {
        pending.extend(roots.iter().rev().map(|&node| (node, 3_u16)));
    }
    let mut ordered = Vec::with_capacity(sub.nodes.len());
    while let Some((node, depth)) = pending.pop() {
        let descendants = children.get(&Some(node.id.as_str()));
        ordered.push((node, depth, descendants.is_some()));
        if let Some(descendants) = descendants {
            let next_depth = depth
                .checked_add(1)
                .filter(|depth| *depth <= 32_767)
                .ok_or("La jerarquía supera la profundidad que se puede exportar a Project.")?;
            pending.extend(descendants.iter().rev().map(|&child| (child, next_depth)));
        }
    }

    if ordered.len() != sub.nodes.len() {
        return Err(format!("La jerarquía de {} contiene un ciclo.", sub.name));
    }
    Ok(ordered)
}
