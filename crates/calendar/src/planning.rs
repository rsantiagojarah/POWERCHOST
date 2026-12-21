use std::collections::HashMap;

use powerchost_domain::{Budget, BudgetTotals, Node, NodeKind, NodeTotals, Resource};
use powerchost_programming::{validate_schedule, Schedule};
use serde::{Deserialize, Serialize};

use crate::amounts::{allocate, cents, sum};
use crate::planning_footer::value_footer;
use crate::planning_hierarchy::ordered_nodes;
use crate::planning_periods::create_periods;
use crate::planning_resource_views::resource_report;
use crate::planning_values::{make_row, AmountScale};
use crate::{time_weights, Period};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(default)]
pub struct PlanningOptions {
    pub mode: String,
    pub period_days: u32,
    pub fixed_day: u32,
    pub second_day: u32,
    pub weekday: u32,
    pub cut_dates: Vec<String>,
    pub ignore_cuts: bool,
    pub labor: bool,
    pub material: bool,
    pub equipment: bool,
    pub format_bars: bool,
}

impl Default for PlanningOptions {
    fn default() -> Self {
        Self {
            mode: "theory".into(),
            period_days: 30,
            fixed_day: 20,
            second_day: 15,
            weekday: 6,
            cut_dates: Vec::new(),
            ignore_cuts: false,
            labor: true,
            material: true,
            equipment: true,
            format_bars: true,
        }
    }
}

#[derive(Serialize)]
pub struct PlanningReport {
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub excel_footer: Vec<PlanningRow>,
    pub layout: String,
    pub dated: bool,
    pub title: String,
    pub columns: Vec<String>,
    pub rows: Vec<PlanningRow>,
    pub periods: Vec<Period>,
    pub cumulative: Vec<String>,
    pub percent: Vec<String>,
    pub unit: String,
}

#[derive(Default, Serialize)]
pub struct PlanningRow {
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub valued: Vec<String>,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub rate: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub variable: String,
    pub kind: String,
    pub depth: usize,
    pub cells: Vec<String>,
}

#[allow(clippy::too_many_arguments)]
pub fn planning_report(
    budget: &Budget,
    resources: &[Resource],
    totals: &BudgetTotals,
    schedule: &Schedule,
    start: &str,
    finish: &str,
    options: &PlanningOptions,
    kind: &str,
) -> Result<PlanningReport, String> {
    if schedule.budget_id != budget.id {
        return Err("El cronograma pertenece a otro presupuesto.".into());
    }
    let expected = budget
        .sub_budgets
        .iter()
        .flat_map(|s| &s.nodes)
        .filter(|node| node.kind == NodeKind::Item)
        .map(|node| node.id.clone())
        .collect::<Vec<_>>();
    validate_schedule(schedule, &expected)?;
    let periods = create_periods(&schedule.tasks, start, finish, options)?;
    let items = schedule
        .tasks
        .iter()
        .map(|task| Ok((task.node_id.as_str(), time_weights(task, &periods)?)))
        .collect::<Result<HashMap<_, _>, String>>()?;
    let calculated = totals
        .nodes
        .iter()
        .map(|item| (item.id.as_str(), item))
        .collect::<HashMap<_, _>>();
    if calculated.len() != totals.nodes.len() {
        return Err("El cálculo contiene identificadores de partida duplicados.".into());
    }
    let data = PlanningData {
        budget,
        totals,
        items,
        calculated,
    };
    if kind != "value" {
        let mut report = resource_report(&data, resources, options, kind, periods)?;
        report.layout = kind.into();
        report.dated = options.mode != "theory";
        crate::planning_footer::resource_footer(&mut report, &data, options, kind)?;
        return Ok(report);
    }
    let PlanningData {
        items, calculated, ..
    } = data;
    let mut report = new_report(
        "Calendario valorizado de avance de obra",
        &budget.currency,
        &["Metrado", "P. unitario", "Parcial"],
        periods,
    );
    let size = report.periods.len();
    let mut direct = vec![0; size];
    for sub in &budget.sub_budgets {
        let ordered = ordered_nodes(sub)?;
        let mut sums = HashMap::<&str, Vec<u128>>::new();
        let mut subtotal = vec![0; size];
        for (node, _) in ordered.iter().rev() {
            let values = if node.kind == NodeKind::Item {
                let result = node_total(&calculated, node)?;
                allocate(cents(&result.partial)?, &items[node.id.as_str()])
                    .map_err(|error| format!("Partida {}. {error}", node.code))?
            } else {
                sums.remove(node.id.as_str())
                    .unwrap_or_else(|| vec![0; size])
            };
            let parent = match node.parent_id.as_deref() {
                Some(id) => sums.entry(id).or_insert_with(|| vec![0; size]),
                None => &mut subtotal,
            };
            *parent = sum(parent, &values)?;
            sums.insert(node.id.as_str(), values);
        }
        direct = sum(&direct, &subtotal)?;
        report.rows.push(make_row(
            "sub",
            0,
            ["", &sub.name, "", "", "", ""],
            &subtotal,
            AmountScale::Money,
        )?);
        for (node, depth) in ordered {
            let (kind, prefix) = if node.kind == NodeKind::Item {
                let result = node_total(&calculated, node)?;
                (
                    "item",
                    [
                        node.code.as_str(),
                        &node.name,
                        &node.unit,
                        &result.quantity,
                        &result.unit_price,
                        &result.partial,
                    ],
                )
            } else {
                ("title", [node.code.as_str(), &node.name, "", "", "", ""])
            };
            report.rows.push(make_row(
                kind,
                depth,
                prefix,
                &sums[node.id.as_str()],
                AmountScale::Money,
            )?);
        }
    }
    report.dated = options.mode != "theory";
    value_footer(&mut report, budget, totals, direct, items.values())?;
    Ok(report)
}

pub(crate) struct PlanningData<'a> {
    pub budget: &'a Budget,
    pub totals: &'a BudgetTotals,
    pub items: HashMap<&'a str, Vec<u128>>,
    pub calculated: HashMap<&'a str, &'a NodeTotals>,
}

pub(crate) fn node_total<'a>(
    calculated: &HashMap<&str, &'a NodeTotals>,
    node: &Node,
) -> Result<&'a NodeTotals, String> {
    calculated
        .get(node.id.as_str())
        .copied()
        .ok_or_else(|| format!("Falta calcular la partida {}.", node.code))
}

pub(crate) fn new_report(
    title: &str,
    unit: &str,
    detail: &[&str],
    periods: Vec<Period>,
) -> PlanningReport {
    let mut columns = ["Item", "Descripción", "Und"]
        .into_iter()
        .chain(detail.iter().copied())
        .map(str::to_string)
        .collect::<Vec<_>>();
    columns.extend(periods.iter().map(|period| period.finish.to_string()));
    columns.push("Total".into());
    PlanningReport {
        excel_footer: Vec::new(),
        layout: "value".into(),
        dated: false,
        title: title.into(),
        columns,
        rows: Vec::new(),
        periods,
        cumulative: Vec::new(),
        percent: Vec::new(),
        unit: unit.into(),
    }
}
