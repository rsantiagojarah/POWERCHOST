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
        extra: Default::default(),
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
    let mut legacy = serde_json::to_value(&programming).unwrap();
    legacy.as_object_mut().unwrap().remove("extra");
    super::archive::validate(&legacy).unwrap();
    let mut invalid_horizon = legacy.clone();
    invalid_horizon["extra"] = serde_json::json!({"horizon":["2026-11-25","2026-11-27"]});
    assert!(super::archive::validate(&invalid_horizon).is_err());
    store
        .save_extension(&budget_id, FEATURE, 1, 0, &legacy)
        .unwrap();
    let options = CalendarOptions {
        period_days: 1,
        cut_dates: Vec::new(),
    };
    let calendar = report(&store, &budget_id, 1, &options).unwrap().2;
    assert_eq!(calendar.rows[0].values, ["1215.85", "1215.85"]);
    let mut current = super::plan::Current::load(&store, &budget_id, 1, Some(1), true).unwrap();
    assert_eq!(
        current.data.extra.horizon,
        Some(("2026-11-24".into(), "2026-11-25".into()))
    );
    let mut invalid = super::plan::Preferences::default();
    invalid.settings.cut_dates.push("2026-12-01".into());
    assert!(current.configure(invalid).is_err());
    let mut prefs = super::plan::Preferences::default();
    prefs.crews.insert("puente".into(), 2);
    current.configure(prefs).unwrap();
    assert!(current.stale());
    super::sync::mark_sent(&mut current, true).unwrap();
    assert!(!current.stale());
    let waiting = current.view();
    assert!(waiting.awaiting_dates);
    let reading = waiting.reading.unwrap();
    assert_eq!(reading.finish, "2026-11-25");
    let mut newer = super::plan::Reading {
        start: reading.start.clone(),
        finish: "2026-11-26".into(),
        schedule: reading.schedule.clone(),
    };
    let task = &mut newer.schedule.tasks[0];
    task.finish = newer.finish.clone();
    task.duration_minutes = 1440;
    task.days.push(WorkDay {
        date: task.finish.clone(),
        minutes: 480,
    });
    let current = super::plan::Current::load(&store, &budget_id, 1, Some(1), true).unwrap();
    assert!(super::sync::confirm(current, &mut store, reading, |_| Ok(newer)).is_err());
    let original = super::plan::Current::load(&store, &budget_id, 1, Some(1), true)
        .unwrap()
        .view();
    assert_eq!(
        original.reading.unwrap().schedule.tasks[0].duration_minutes,
        960
    );

    workspace.projects[0].budgets[0].prices[0].amount = "40".into();
    store.save(1, &workspace).unwrap();
    let updated = report(&store, &budget_id, 2, &options).unwrap().2;
    assert_ne!(updated.rows[0].partial, calendar.rows[0].partial);

    workspace.projects[0].budgets[0].sub_budgets[0].nodes[0].quantity = "100".into();
    store.save(2, &workspace).unwrap();
    let error = report(&store, &budget_id, 3, &options).err().unwrap();
    assert!(error.contains("Los metrados, rendimientos o jornada cambiaron"));
}

#[test]
fn crews_settings_and_presentations_survive_reopen_without_rewriting_budget() {
    use super::plan::{Current, Preferences};
    use serde_json::json;
    let (mut budget, resources) = fixtures::reference_budget();
    budget.sub_budgets[0].nodes.remove(1);
    let id = budget.id.clone();
    let mut store = Store::open(":memory:").unwrap();
    let workspace = Workspace {
        catalogs: Default::default(),
        resources,
        folders: vec![],
        projects: vec![Project {
            id: "obra".into(),
            name: "Prueba".into(),
            group_number: None,
            client: String::new(),
            location: String::new(),
            folder_id: None,
            settings: None,
            budgets: vec![budget],
        }],
    };
    store.save(0, &workspace).unwrap();
    let mut c = Current::load(&store, &id, 1, Some(0), false).unwrap();
    let mut settings: Preferences = serde_json::from_value(json!({
       "crews":{"puente":3},"settings":{"mode":"month"},
       "presentations":[{"id":"1","name":"Mes","settings":{"mode":"month"},"unit":"money",
         "series":[{"id":"1","name":"Avance programado","settings":{"mode":"month"}}]}]
    }))
    .unwrap();
    c.configure(settings.clone()).unwrap();
    assert_eq!(c.save(&mut store).unwrap().times[0].duration, Some(2));
    assert!(Current::load(&store, &id, 1, Some(0), false).is_err());
    let mut c = Current::load(&store, &id, 1, Some(1), true).unwrap();
    assert_eq!(c.budget.analyses[0].productivity, "80");
    assert_eq!(c.budget.sub_budgets[0].nodes[0].quantity, "241.96");
    assert!(!c.stale());
    let saved = serde_json::to_value(&c.data).unwrap();
    super::archive::validate(&saved).unwrap();
    assert_eq!(
        saved["extra"]["preferences"]["presentations"][0]["series"][0]["settings"]["mode"],
        "month"
    );
    settings.crews.insert("otra".into(), 1);
    assert!(c.configure(settings.clone()).is_err());
    settings.crews.remove("otra");
    settings.crews.insert("puente".into(), 0);
    assert!(c.configure(settings.clone()).is_err());
    c.data.basis = super::basis(&c.budget, &c.totals).unwrap();
    c.data.export_token = Some("token".into());
    c.data.extra.linked_crews = c.data.extra.preferences.crews.clone();
    assert!(!c.stale());
    settings.crews.insert("puente".into(), 2);
    c.configure(settings).unwrap();
    assert!(c.stale());
    let changed = c.save(&mut store).unwrap();
    assert!(changed.stale && changed.linked);
    assert_eq!(changed.times[0].tu, "3.0245");
    assert!(report(
        &store,
        &id,
        1,
        &CalendarOptions {
            period_days: 30,
            cut_dates: vec![]
        }
    )
    .is_err());
}
