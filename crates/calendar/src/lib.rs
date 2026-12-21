mod amounts;
mod periods;
mod planning;
mod planning_footer;
mod planning_footer_formula;
mod planning_hierarchy;
mod planning_item_views;
mod planning_periods;
mod planning_resource_rows;
mod planning_resource_views;
mod planning_resources;
mod planning_values;

pub use planning::{planning_report, PlanningOptions, PlanningReport, PlanningRow};

use std::collections::HashMap;

use chrono::NaiveDate;
use powerchost_domain::{Budget, BudgetTotals, NodeKind};
use powerchost_programming::{Schedule, ScheduledTask};
use serde::{Deserialize, Serialize};

use amounts::{allocate, cents, money, sum};
pub use periods::Period;
use periods::{create, date};

#[derive(Deserialize, Serialize, Clone)]
pub struct CalendarOptions {
    pub period_days: u32,
    #[serde(default)]
    pub cut_dates: Vec<String>,
}

#[derive(Serialize)]
pub struct Calendar {
    pub periods: Vec<Period>,
    pub rows: Vec<CalendarItem>,
    pub summary: Vec<CalendarTotal>,
}

#[derive(Serialize)]
pub struct CalendarItem {
    pub code: String,
    pub name: String,
    pub unit: String,
    pub quantity: String,
    pub unit_price: String,
    pub partial: String,
    pub values: Vec<String>,
}

#[derive(Serialize)]
pub struct CalendarTotal {
    pub label: &'static str,
    pub total: String,
    pub values: Vec<String>,
}

pub fn calculate_calendar(
    budget: &Budget,
    totals: &BudgetTotals,
    schedule: &Schedule,
    options: &CalendarOptions,
) -> Result<Calendar, String> {
    if budget.id != schedule.budget_id {
        return Err("El cronograma pertenece a otro presupuesto.".into());
    }
    let periods = create(&schedule.tasks, options)?;
    let tasks: HashMap<_, _> = schedule
        .tasks
        .iter()
        .map(|t| (t.node_id.as_str(), t))
        .collect();
    let calculated: HashMap<_, _> = totals.nodes.iter().map(|t| (t.id.as_str(), t)).collect();
    let mut direct = vec![0; periods.len()];
    let mut rows = Vec::new();
    for node in budget.sub_budgets.iter().flat_map(|sub| &sub.nodes) {
        if node.kind != NodeKind::Item {
            continue;
        }
        let task = tasks
            .get(node.id.as_str())
            .ok_or_else(|| format!("La partida {} aún no tiene fechas de Project.", node.code))?;
        let result = calculated
            .get(node.id.as_str())
            .ok_or("Falta calcular una partida.")?;
        let weights = time_weights(task, &periods)?;
        let values = allocate(cents(&result.partial)?, &weights)
            .map_err(|error| format!("Partida {}. {error}", node.code))?;
        direct = sum(&direct, &values)?;
        rows.push(CalendarItem {
            code: node.code.clone(),
            name: node.name.clone(),
            unit: node.unit.clone(),
            quantity: result.quantity.clone(),
            unit_price: result.unit_price.clone(),
            partial: result.partial.clone(),
            values: values.into_iter().map(money).collect(),
        });
    }
    if tasks.len() != schedule.tasks.len() || tasks.len() != rows.len() {
        return Err(
            "El cronograma y las partidas ya no coinciden. Obtén las fechas nuevamente.".into(),
        );
    }
    let summary = summarize(totals, direct)?;
    Ok(Calendar {
        periods,
        rows,
        summary,
    })
}

fn time_weights(task: &ScheduledTask, periods: &[Period]) -> Result<Vec<u128>, String> {
    let mut weights = vec![0u128; periods.len()];
    let start = date(&task.start)?;
    let finish = date(&task.finish)?;
    let mut last: Option<NaiveDate> = None;
    for day in &task.days {
        let day_date = date(&day.date)?;
        if day_date < start || day_date > finish || last.is_some_and(|value| day_date <= value) {
            return Err("El detalle de días laborables de una actividad es inconsistente.".into());
        }
        last = Some(day_date);
        let index = periods.partition_point(|period| period.finish < day_date);
        let value = weights
            .get_mut(index)
            .ok_or("Día laborable fuera del calendario.")?;
        *value += u128::from(day.minutes);
    }
    if weights.iter().sum::<u128>() != u128::from(task.duration_minutes) {
        return Err("Los días laborables no concilian con la duración de Project.".into());
    }
    Ok(weights)
}

fn summarize(totals: &BudgetTotals, direct: Vec<u128>) -> Result<Vec<CalendarTotal>, String> {
    let overhead = allocate(cents(&totals.overhead)?, &direct)?;
    let profit = allocate(cents(&totals.profit)?, &direct)?;
    let subtotal = sum(&sum(&direct, &overhead)?, &profit)?;
    let tax = allocate(cents(&totals.tax)?, &subtotal)?;
    let total = sum(&subtotal, &tax)?;
    if total.iter().sum::<u128>() != cents(&totals.total)? {
        return Err("El total por periodos no concilia con el presupuesto.".into());
    }
    let cumulative = total
        .iter()
        .scan(0, |previous, amount| {
            *previous += amount;
            Some(*previous)
        })
        .collect();
    Ok([
        ("Costo directo", &totals.direct_cost, direct),
        ("Gastos generales", &totals.overhead, overhead),
        ("Utilidad", &totals.profit, profit),
        ("Subtotal", &totals.subtotal, subtotal),
        ("Impuesto", &totals.tax, tax),
        ("Presupuesto total", &totals.total, total),
        ("Total acumulado", &totals.total, cumulative),
    ]
    .into_iter()
    .map(|(label, total, values)| CalendarTotal {
        label,
        total: total.clone(),
        values: values.into_iter().map(money).collect(),
    })
    .collect())
}
