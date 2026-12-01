use powerchost_domain::Project;
use powerchost_domain::Workspace;
use powerchost_programming::{ScheduledTask, WorkDay};

use super::{
    basis, calculate_budget, report, CalendarOptions, Programming, Schedule, Store, FEATURE,
};

#[path = "../../../../crates/domain/tests/common/mod.rs"]
mod fixtures;

#[test]
fn calendar_refreshes_prices_and_rejects_outdated_durations() {
    let (mut budget, resources) = fixtures::reference_budget();
    budget.sub_budgets[0].nodes.remove(1);
    let budget_id = budget.id.clone();
    let mut store = Store::open(":memory:").unwrap();
    let totals = calculate_budget(&budget, &resources).unwrap();
    let mut workspace = Workspace {
        catalogs: Default::default(),
        resources,
        folders: Vec::new(),
        projects: vec![Project {
            id: "obra".into(),
            group_number: None,
            name: "Obra de prueba".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            budgets: vec![budget.clone()],
            settings: None,
        }],
    };
    store.save(0, &workspace).unwrap();
    let programming = Programming {
        basis: basis(&budget, &totals).unwrap(),
        export_token: Some("exportacion-prueba".into()),
        schedule: Some(Schedule {
            budget_id: budget_id.clone(),
            tasks: vec![ScheduledTask {
                node_id: "puente".into(),
                start: "2026-11-24".into(),
                finish: "2026-11-25".into(),
                duration_minutes: 960,
                days: ["2026-11-24", "2026-11-25"]
                    .map(|date| WorkDay {
                        date: date.into(),
                        minutes: 480,
                    })
                    .to_vec(),
            }],
        }),
    };
    store
        .save_extension(&budget_id, FEATURE, 1, 0, &programming)
        .unwrap();
    let options = CalendarOptions {
        period_days: 1,
        cut_dates: Vec::new(),
    };
    let calendar = report(&store, &budget_id, 1, &options).unwrap().2;
    assert_eq!(calendar.rows[0].values, ["1215.85", "1215.85"]);

    workspace.projects[0].budgets[0].prices[0].amount = "40".into();
    store.save(1, &workspace).unwrap();
    let updated = report(&store, &budget_id, 2, &options).unwrap().2;
    assert_ne!(updated.rows[0].partial, calendar.rows[0].partial);

    workspace.projects[0].budgets[0].sub_budgets[0].nodes[0].quantity = "100".into();
    store.save(2, &workspace).unwrap();
    let error = report(&store, &budget_id, 3, &options).err().unwrap();
    assert!(error.contains("Los metrados, rendimientos o jornada cambiaron"));
}
