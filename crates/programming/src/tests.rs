use powerchost_domain::{
    Analysis, Budget, BudgetStatus, BudgetTotals, Footer, Node, NodeKind, NodeTotals, SubBudget,
};
use serde_json::{json, Value};

use crate::{document_marker, export, import, marker};

#[cfg(windows)]
mod bridge;
#[cfg(windows)]
mod office;
mod planned;
#[cfg(windows)]
mod planned_bridge;

const TOKEN: &str = "exportacion-actual";

#[test]
fn exports_preorder_even_when_the_input_is_not_in_preorder() {
    let budget = fixture();
    let result = export::request(&budget, &totals(), TOKEN).unwrap();
    assert_eq!(result.hours_per_day, "8");
    assert_eq!(
        result.rows.iter().map(|row| row.depth).collect::<Vec<_>>(),
        [1, 2, 2, 3, 4, 4, 2]
    );
    let tasks: Vec<_> = result
        .rows
        .iter()
        .filter(|row| row.marker.is_some())
        .collect();
    assert_eq!(tasks[0].code, "01.01");
    assert_eq!(tasks[0].duration_minutes, Some(1920));
    assert_eq!(tasks[1].duration_minutes, Some(960));
    assert_eq!(
        tasks[0].marker,
        Some(marker(&budget.id, TOKEN, "perfilado").unwrap())
    );
    assert_eq!(
        result.document_marker,
        document_marker(&budget.id, TOKEN).unwrap()
    );
}

#[test]
fn planned_export_and_update_use_whole_days_and_preserve_identity() {
    let budget = fixture();
    let crews = std::collections::HashMap::from([("perfilado".into(), 3)]);
    let planned = export::request_planned(&budget, &totals(), TOKEN, &crews, true).unwrap();
    let tasks: Vec<_> = planned
        .rows
        .iter()
        .filter(|row| row.marker.is_some())
        .collect();
    assert_eq!(tasks[0].duration_minutes, Some(960));
    assert_eq!(tasks[1].duration_minutes, Some(960));
    assert_eq!(
        tasks[0].marker,
        Some(marker(&budget.id, TOKEN, "perfilado").unwrap())
    );
}

#[test]
fn rejects_an_export_with_a_cycle_or_without_productivity() {
    let mut budget = fixture();
    budget.sub_budgets[0].nodes[1].parent_id = Some("titulo".into());
    assert!(export::request(&budget, &totals(), TOKEN)
        .unwrap_err()
        .contains("ciclo"));
    let mut budget = fixture();
    budget.analyses[0].productivity = "0".into();
    assert!(export::request(&budget, &totals(), TOKEN)
        .unwrap_err()
        .contains("rendimiento"));
}

#[test]
fn reconciles_reordered_tasks_by_marker_and_preserves_working_days() {
    let budget = fixture();
    let request = import::request(&budget, TOKEN).unwrap();
    let first = imported(&request.expected[0].marker);
    let second = imported(&request.expected[1].marker);
    let response = serde_json::from_value(json!({"tasks": [second, first]})).unwrap();
    let schedule = import::reconcile(&budget, &request, response).unwrap();

    assert_eq!(schedule.budget_id, budget.id);
    assert_eq!(schedule.tasks[0].node_id, "perfilado");
    assert_eq!(schedule.tasks[1].node_id, "compactado");
    assert_eq!(schedule.tasks[0].duration_minutes, 840);
    assert_eq!(schedule.tasks[0].days[0].date, "2026-11-27");
    assert_eq!(schedule.tasks[0].days[1].date, "2026-11-30");
}

#[test]
fn rejects_missing_duplicate_and_foreign_project_tasks() {
    let budget = fixture();
    let request = import::request(&budget, TOKEN).unwrap();
    let first = imported(&request.expected[0].marker);
    let foreign = imported(&marker("otro", TOKEN, "compactado").unwrap());
    let stale = imported(&marker(&budget.id, "obsoleto", "compactado").unwrap());
    for (error, tasks) in [
        ("Falta la partida 01.02", vec![first.clone()]),
        ("duplicada", vec![first.clone(), first]),
        ("no pertenece", vec![foreign]),
        ("no pertenece", vec![stale]),
    ] {
        let response = serde_json::from_value(json!({"tasks": tasks})).unwrap();
        assert!(import::reconcile(&budget, &request, response)
            .unwrap_err()
            .contains(error));
    }
}

#[test]
fn planned_read_covers_milestones_and_falls_back_to_task_dates() {
    let budget = fixture();
    let request = import::request(&budget, TOKEN).unwrap();
    let tasks: Vec<_> = request
        .expected
        .iter()
        .map(|task| imported(&task.marker))
        .collect();
    for (start, finish, expected_start, expected_finish) in [
        (
            Some("2026-11-25"),
            Some("2026-12-05"),
            "2026-11-25",
            "2026-12-05",
        ),
        (None, None, "2026-11-27", "2026-11-30"),
    ] {
        let response = serde_json::from_value(
            json!({"tasks": tasks, "project_start": start, "project_finish": finish}),
        )
        .unwrap();
        let (_, start, finish) = import::reconcile_planned(&budget, &request, response).unwrap();
        assert_eq!(
            (start.as_str(), finish.as_str()),
            (expected_start, expected_finish)
        );
    }
}

#[test]
fn rejects_unreconciled_minutes_and_days_outside_the_task() {
    let budget = fixture();
    let request = import::request(&budget, TOKEN).unwrap();
    let mut invalid_minutes = imported(&request.expected[0].marker);
    invalid_minutes["duration_minutes"] = json!(841);
    let mut invalid_date = imported(&request.expected[0].marker);
    invalid_date["days"][0]["date"] = json!("2026-11-26");
    for (error, task) in [
        ("no coinciden", invalid_minutes),
        ("fuera del intervalo", invalid_date),
    ] {
        let response = serde_json::from_value(json!({"tasks": [task]})).unwrap();
        assert!(import::reconcile(&budget, &request, response)
            .unwrap_err()
            .contains(error));
    }
}

fn imported(marker: &str) -> Value {
    json!({
        "marker": marker,
        "start": "2026-11-27",
        "finish": "2026-11-30",
        "duration_minutes": 840,
        "days": [{"date": "2026-11-27", "minutes": 480}, {"date": "2026-11-30", "minutes": 360}]
    })
}

fn fixture() -> Budget {
    Budget {
        id: "revisión con acento".into(),
        name: "Carretera".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![SubBudget {
            id: "sub".into(),
            name: "Movimiento de tierras".into(),
            nodes: vec![
                item("perfilado", "01.01"),
                Node {
                    kind: NodeKind::Title,
                    parent_id: None,
                    ..item("titulo", "01")
                },
                item("compactado", "01.02"),
            ],
        }],
        prices: vec![],
        analyses: vec![Analysis {
            id: "apu".into(),
            code: None,
            own_code: String::new(),
            origin: None,
            name: "Perfilado y compactado".into(),
            unit: "m2".into(),
            productivity: "80".into(),
            components: vec![],
        }],
        footer: Footer::classic("0", "0", "0"),
    }
}

fn item(id: &str, code: &str) -> Node {
    Node {
        id: id.into(),
        parent_id: Some("titulo".into()),
        kind: NodeKind::Item,
        code: code.into(),
        name: id.into(),
        unit: "m2".into(),
        quantity: "0".into(),
        analysis_id: Some("apu".into()),
        measurements: vec![],
    }
}

fn totals() -> BudgetTotals {
    let nodes = [("perfilado", "241.96"), ("compactado", "160")]
        .into_iter()
        .map(|(id, quantity)| NodeTotals {
            id: id.into(),
            quantity: quantity.into(),
            unit_price: "10.05".into(),
            partial: "0".into(),
        })
        .collect();
    BudgetTotals {
        nodes,
        analyses: vec![],
        direct_cost: "0".into(),
        overhead: "0".into(),
        profit: "0".into(),
        subtotal: "0".into(),
        tax: "0".into(),
        total: "0".into(),
        footer_lines: vec![],
        footer_error: None,
    }
}
