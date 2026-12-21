mod first_apu;

use powerchost_domain::{BudgetStatus, Client, ProjectCurrency, ProjectLocation, ProjectSettings};

use super::fixture;
use crate::Store;

fn details() -> ProjectSettings {
    ProjectSettings {
        client_id: Some("cliente".into()),
        location_id: Some("distrito".into()),
        locality: "Sector Norte".into(),
        cost_date: Some("2028-02-29".into()),
        default_currency: "USD".into(),
        default_workday_hours: "7.500000".into(),
        analysis_group: "Corredor Norte".into(),
        letterhead_left: "Entidad".into(),
        letterhead_right: "Oficina técnica".into(),
        direct_administration: true,
        consecutive_items: false,
    }
}

fn configure(workspace: &mut powerchost_domain::Workspace) {
    workspace.catalogs.locations_seeded = true;
    workspace.catalogs.clients.push(Client {
        id: "cliente".into(),
        code: "0001".into(),
        name: "Municipalidad".into(),
    });
    workspace.catalogs.locations.push(ProjectLocation {
        id: "distrito".into(),
        code: "150101".into(),
        district: "Lima".into(),
        province: "Lima".into(),
        department: "Lima".into(),
    });
    workspace.projects[0].settings = Some(details());
}

fn currency(code: &str, symbol: &str, name: &str) -> ProjectCurrency {
    ProjectCurrency {
        code: code.into(),
        symbol: symbol.into(),
        name: name.into(),
    }
}

#[test]
fn currency_catalog_is_validated_and_legacy_payloads_keep_saved_entries() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    configure(&mut workspace);
    workspace.catalogs.currencies = vec![
        currency("PEN", "S/", "Soles"),
        currency("USD", "$", "Dólares"),
        currency("EUR", "€", "Euros"),
    ];
    let saved = store.save(0, &workspace).unwrap();
    let mut payload = serde_json::to_value(&saved.data).unwrap();
    payload["catalogs"]
        .as_object_mut()
        .unwrap()
        .remove("currencies");
    let legacy = serde_json::from_value(payload).unwrap();
    let restored = store.save(1, &legacy).unwrap();
    assert_eq!(
        restored.data.catalogs.currencies,
        saved.data.catalogs.currencies
    );

    let mut candidate = restored.data.clone();
    candidate
        .catalogs
        .currencies
        .push(currency(" pen ", "S/", "Duplicado"));
    assert!(store.save(2, &candidate).unwrap_err().contains("duplicado"));
    candidate.catalogs.currencies.pop();
    candidate.catalogs.currencies[2].symbol.clear();
    assert!(store.save(2, &candidate).unwrap_err().contains("símbolo"));

    let mut candidate = restored.data.clone();
    candidate.catalogs.currencies.remove(0);
    assert!(store.save(2, &candidate).unwrap_err().contains("en uso"));
    let mut candidate = restored.data.clone();
    candidate.catalogs.currencies.remove(1);
    assert!(store.save(2, &candidate).unwrap_err().contains("en uso"));
    assert_eq!(store.load().unwrap(), restored);
    let mut candidate = restored.data.clone();
    candidate.catalogs.currencies.pop();
    let updated = store.save(2, &candidate).unwrap();
    assert_eq!(
        updated.data.catalogs.currencies,
        candidate.catalogs.currencies
    );
    assert_eq!(store.load().unwrap(), updated);
}

#[test]
fn round_trips_catalogs_and_project_defaults_without_rewriting_closed_budgets() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("ficha.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let mut workspace = fixture::workspace();
    let closed = &mut workspace.projects[0].budgets[0];
    closed.status = BudgetStatus::Closed;
    closed.direct_administration = true;
    closed.consecutive_items = true;
    let old = store.save(0, &workspace).unwrap();
    let mut workspace = old.data.clone();
    configure(&mut workspace);
    let saved = store.save(1, &workspace).unwrap();
    assert_eq!(saved.data.projects[0].budgets, old.data.projects[0].budgets);
    assert_eq!(saved.data.projects[0].group_number, Some(1));
    drop(store);

    let mut store = Store::open(&path).unwrap();
    let reopened = store.load().unwrap();
    assert_eq!(reopened, saved);
    assert_eq!(reopened.data.catalogs, workspace.catalogs);
    assert_eq!(reopened.data.projects[0].settings, Some(details()));
    let mut candidate = reopened.data.clone();
    candidate.projects[0].budgets[0].direct_administration = false;
    assert!(store.save(2, &candidate).unwrap_err().contains("cerrado"));
    candidate.projects[0].budgets[0].direct_administration = true;
    candidate.projects[0].budgets[0].consecutive_items = false;
    assert!(store.save(2, &candidate).unwrap_err().contains("cerrado"));
    assert_eq!(store.load().unwrap(), reopened);
}

#[test]
fn migrates_v3_preserving_legacy_text_and_apu_numbers() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("v3.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let original = store.save(0, &fixture::workspace()).unwrap();
    fixture::downgrade_components(&store);
    store
        .connection
        .execute_batch(
            "ALTER TABLE projects DROP COLUMN settings;
             ALTER TABLE budgets DROP COLUMN direct_administration;
             ALTER TABLE budgets DROP COLUMN consecutive_items;
             DROP TABLE project_catalogs;
             ALTER TABLE budgets DROP COLUMN footer_json;
             PRAGMA user_version = 3;",
        )
        .unwrap();
    drop(store);

    let reopened = Store::open(&path).unwrap().load().unwrap();
    assert_eq!(reopened, original);
    assert!(reopened.data.catalogs.clients.is_empty());
    assert!(reopened.data.projects[0].settings.is_none());
    assert_eq!(reopened.data.projects[0].client, "Municipalidad");
    assert_eq!(reopened.data.projects[0].location, "Lima");
    let budget = &reopened.data.projects[0].budgets[0];
    assert!(!budget.direct_administration);
    assert!(!budget.consecutive_items);
}

#[test]
fn invalid_settings_and_catalog_deletions_do_not_change_the_database() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    configure(&mut workspace);
    let saved = store.save(0, &workspace).unwrap();

    let mut candidate = saved.data.clone();
    candidate.catalogs.clients.clear();
    assert!(store.save(1, &candidate).unwrap_err().contains("cliente"));
    let mut candidate = saved.data.clone();
    candidate.projects[0].settings.as_mut().unwrap().cost_date = Some("2026-02-29".into());
    assert!(store.save(1, &candidate).unwrap_err().contains("fecha"));
    let mut candidate = saved.data.clone();
    candidate.projects[0]
        .settings
        .as_mut()
        .unwrap()
        .default_workday_hours = "25".into();
    assert!(store.save(1, &candidate).unwrap_err().contains("Jornada"));
    assert_eq!(store.load().unwrap(), saved);
}

#[test]
fn legacy_payload_preserves_catalogs_and_keeps_a_client_text_edit() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    configure(&mut workspace);
    let saved = store.save(0, &workspace).unwrap();
    let mut payload = serde_json::to_value(&saved.data).unwrap();
    payload.as_object_mut().unwrap().remove("catalogs");
    let project = payload["projects"][0].as_object_mut().unwrap();
    project.remove("settings");
    project.insert("client".into(), "Cliente por texto".into());
    let budget = project["budgets"][0].as_object_mut().unwrap();
    budget.remove("direct_administration");
    budget.remove("consecutive_items");

    let candidate = serde_json::from_value(payload).unwrap();
    let actual = store.save(1, &candidate).unwrap();
    assert_eq!(actual.data.catalogs, saved.data.catalogs);
    assert_eq!(actual.data.projects[0].client, "Cliente por texto");
    let mut expected = details();
    expected.client_id = None;
    assert_eq!(actual.data.projects[0].settings, Some(expected));
    let budget = &actual.data.projects[0].budgets[0];
    assert!(!budget.direct_administration);
    assert!(!budget.consecutive_items);
}
