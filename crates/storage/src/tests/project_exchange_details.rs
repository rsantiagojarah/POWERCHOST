use super::fixture;
use crate::Store;
use powerchost_domain::{BudgetStatus, Client, ProjectCurrency, ProjectLocation, ProjectSettings};
use serde_json::{json, Value};

fn detailed() -> powerchost_domain::Workspace {
    let mut data = fixture::workspace();
    data.catalogs.clients = vec![
        Client {
            id: "client".into(),
            code: "001".into(),
            name: "Cliente".into(),
        },
        Client {
            id: "other".into(),
            code: "002".into(),
            name: "Otro cliente".into(),
        },
    ];
    data.catalogs.locations = vec![ProjectLocation {
        id: "location".into(),
        code: "150101".into(),
        district: "Lima".into(),
        province: "Lima".into(),
        department: "Lima".into(),
    }];
    data.catalogs.currencies = vec![
        ProjectCurrency {
            code: "PEN".into(),
            symbol: "S/".into(),
            name: "Sol".into(),
        },
        ProjectCurrency {
            code: "USD".into(),
            symbol: "$".into(),
            name: "Dólar".into(),
        },
    ];
    data.projects[0].settings = Some(ProjectSettings {
        client_id: Some("client".into()),
        location_id: Some("location".into()),
        letterhead_left: "Membrete".into(),
        cost_date: Some("2026-12-14".into()),
        ..Default::default()
    });
    let mut closed = data.projects[0].budgets[0].clone();
    closed.id = "closed-budget".into();
    closed.status = BudgetStatus::Closed;
    data.projects[0].budgets.push(closed);
    data
}

#[test]
fn project_scope_catalogs_closed_revisions_extensions_and_reopen_are_preserved() {
    let dir = tempfile::tempdir().unwrap();
    let mut source = Store::open(":memory:").unwrap();
    let mut data = detailed();
    let mut unrelated = data.projects[0].clone();
    unrelated.id = "other-project".into();
    unrelated.budgets.clear();
    data.projects.push(unrelated);
    let mut unused = data.resources[0].clone();
    unused.id = "unused".into();
    unused.code = "UNUSED".into();
    data.resources.push(unused);
    let saved = source.save(0, &data).unwrap();
    let formulas =
        json!([{"id":"f1","definition":{"name":"Fórmula","sub_budget_ids":["calzada"]}}]);
    let programming = json!({"basis":{"items":[]},"export_token":"live-token",
        "schedule":{"budget_id":"revision-uno","tasks":[{"node_id":"partida","start":"2026-12-14"}]}});
    source
        .save_extension("revision-uno", "formulas", saved.revision, 0, &formulas)
        .unwrap();
    source
        .save_extension(
            "revision-uno",
            "programacion",
            saved.revision,
            0,
            &programming,
        )
        .unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    assert_eq!(archive.catalogs.clients.len(), 1);
    assert_eq!(archive.catalogs.currencies.len(), 1);
    assert_eq!(archive.resources.len(), 1);
    assert_eq!(archive.project.folder_id, None);
    let path = dir.path().join("target.sqlite3");
    let mut target = Store::open(&path).unwrap();
    let existing = target.save(0, &detailed()).unwrap();
    let (imported, id) = target
        .import_project(existing.revision, &archive, Some("z1"))
        .unwrap();
    let project = imported.data.projects.iter().find(|p| p.id == id).unwrap();
    assert_eq!(project.folder_id.as_deref(), Some("z1"));
    assert_eq!(project.settings, archive.project.settings);
    assert_eq!(project.budgets[1].status, BudgetStatus::Closed);
    assert_eq!(imported.data.projects[0], existing.data.projects[0]);
    let budget_id = &project.budgets[0].id;
    let f = target
        .load_extension::<Value>(budget_id, "formulas", imported.revision)
        .unwrap()
        .unwrap();
    assert_eq!(f.data, formulas);
    assert_eq!(f.version, 1);
    let p = target
        .load_extension::<Value>(budget_id, "programacion", imported.revision)
        .unwrap()
        .unwrap();
    assert_eq!(p.data["schedule"]["budget_id"], budget_id.as_str());
    assert_eq!(
        p.data["schedule"]["tasks"],
        programming["schedule"]["tasks"]
    );
    assert_eq!(p.data["export_token"], Value::Null);
    drop(target);
    assert_eq!(Store::open(path).unwrap().load().unwrap(), imported);
}

#[test]
fn sql_failure_rolls_back_new_resources_catalogs_codes_modules_and_revision() {
    let mut source = Store::open(":memory:").unwrap();
    let saved = source.save(0, &detailed()).unwrap();
    source
        .save_extension("revision-uno", "formulas", saved.revision, 0, &json!([]))
        .unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    let mut target = Store::open(":memory:").unwrap();
    let before = target.load().unwrap();
    target.connection.execute_batch("CREATE TRIGGER fail_module BEFORE INSERT ON budget_extensions BEGIN SELECT RAISE(ABORT,'forced'); END;").unwrap();
    assert!(target
        .import_project(0, &archive, None)
        .unwrap_err()
        .contains("forced"));
    assert_eq!(target.load().unwrap(), before);
    for table in ["analysis_groups", "analysis_codes", "budget_extensions"] {
        let count: i64 = target
            .connection
            .query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |r| r.get(0))
            .unwrap();
        assert_eq!(count, 0, "{table}");
    }
}

#[test]
fn missing_references_conflicting_catalogs_and_ambiguous_codes_abort() {
    let mut source = Store::open(":memory:").unwrap();
    let saved = source.save(0, &detailed()).unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    for case in 0..5 {
        let mut bad = archive.clone();
        match case {
            0 => bad.catalogs.clients[0].name = "Otro nombre".into(),
            1 => bad.catalogs.locations[0].district = "Otro distrito".into(),
            2 => bad.catalogs.currencies[0].symbol = "S/.".into(),
            3 => {
                let mut duplicate = bad.resources[0].clone();
                duplicate.id = "duplicate".into();
                bad.resources.push(duplicate);
            }
            _ => {
                bad.project.budgets[0].sub_budgets[0].nodes[0].analysis_id = Some("missing".into())
            }
        }
        assert!(
            source.import_project(saved.revision, &bad, None).is_err(),
            "case {case}"
        );
        assert_eq!(source.load().unwrap(), saved);
    }
}
