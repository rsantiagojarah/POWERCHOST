mod catalog;
mod fixture;
mod footer;
mod project_exchange;
mod project_exchange_details;
mod project_exchange_indices;
mod project_exchange_origin;
mod project_settings;
mod sub_analysis;
mod title_catalog;

use powerchost_domain::{BudgetStatus, Folder, ResourceKind, Workspace};
use rusqlite::Connection;

use crate::{Store, StoredWorkspace};

#[test]
fn reopens_the_workspace_with_exact_decimals_and_order() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let mut original = fixture::workspace();
    let mut store = Store::open(&path).unwrap();

    assert_eq!(
        store.load().unwrap(),
        StoredWorkspace {
            revision: 0,
            data: Workspace::default(),
        }
    );
    let expected = store.save(0, &original).unwrap();
    drop(store);

    let reopened = Store::open(&path).unwrap().load().unwrap();
    assert_eq!(reopened, expected);
    assert_eq!(reopened.revision, 1);
    original.projects[0].group_number = Some(1);
    original.projects[0].budgets[0].analyses[0].code = Some(1);
    assert_eq!(reopened.data, original);
}

#[test]
fn rejects_a_stale_save_from_a_second_connection() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let mut first = Store::open(&path).unwrap();
    let mut second = Store::open(&path).unwrap();
    let stale_revision = second.load().unwrap().revision;
    let saved = first.save(0, &fixture::workspace()).unwrap();

    let error = second
        .save(stale_revision, &Workspace::default())
        .unwrap_err();
    assert!(error.contains("desactualizada"), "{error}");
    assert_eq!(second.load().unwrap(), saved);
}

#[test]
fn rolls_back_partial_sql_changes_and_preserves_the_revision() {
    let mut store = Store::open(":memory:").unwrap();
    let original = fixture::workspace();
    let saved = store.save(0, &original).unwrap();
    store
        .connection
        .execute_batch(
            "CREATE TEMP TRIGGER fail_insert BEFORE INSERT ON projects
             WHEN NEW.name = 'Error de prueba' BEGIN
                 SELECT RAISE(ABORT, 'Interrupción de prueba');
             END;",
        )
        .unwrap();

    let mut changed = original;
    changed.folders.push(Folder {
        id: "nueva".into(),
        name: "Nueva carpeta".into(),
        parent_id: None,
    });
    changed.projects[0].name = "Error de prueba".into();

    let error = store.save(1, &changed).unwrap_err();
    assert!(error.contains("Interrupción de prueba"), "{error}");
    assert_eq!(store.load().unwrap(), saved);
}

#[test]
fn failed_analysis_registration_keeps_numbers_and_previous_data() {
    let mut store = Store::open(":memory:").unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    let project = &saved.data.projects[0];
    let budget = &project.budgets[0];
    let mut analysis = budget.analyses[0].clone();
    analysis.id = "alta-prueba".into();
    store
        .connection
        .execute_batch(
            "CREATE TEMP TRIGGER fail_component BEFORE INSERT ON components
         WHEN NEW.analysis_id = 'alta-prueba' BEGIN
             SELECT RAISE(ABORT, 'Fallo al guardar un componente');
         END;",
        )
        .unwrap();

    let error = store
        .register_analysis(1, project, &budget.id, &analysis)
        .unwrap_err();
    assert!(error.contains("Fallo al guardar un componente"), "{error}");
    assert_eq!(store.load().unwrap(), saved);
    store
        .connection
        .execute_batch("DROP TRIGGER fail_component")
        .unwrap();

    let retried = store
        .register_analysis(1, project, &budget.id, &analysis)
        .unwrap();
    assert_eq!(retried.revision, 2);
    assert_eq!(
        retried.data.projects[0].budgets[0].analyses[1].code,
        Some(2)
    );
    assert_eq!(retried, store.load().unwrap());
}

#[test]
fn protects_closed_budgets_and_the_resources_they_use() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    workspace.projects[0].budgets[0].status = BudgetStatus::Closed;
    let saved = store.save(0, &workspace).unwrap();

    let mut changed = workspace.clone();
    changed.projects[0].budgets[0].prices[0].amount = "19.95".into();
    let error = store.save(1, &changed).unwrap_err();
    assert!(error.contains("presupuesto cerrado"), "{error}");

    let mut changed = workspace.clone();
    changed.resources[0].kind = ResourceKind::Labor;
    let error = store.save(1, &changed).unwrap_err();
    assert!(
        error.contains("insumo") && error.contains("cerrado"),
        "{error}"
    );

    let mut changed = workspace.clone();
    changed.projects[0].budgets.remove(0);
    let error = store.save(1, &changed).unwrap_err();
    assert!(error.contains("presupuesto cerrado"), "{error}");

    assert_eq!(store.load().unwrap(), saved);

    let mut draft = workspace.projects[0].budgets[0].clone();
    draft.id = "revision-dos".into();
    draft.status = BudgetStatus::Draft;
    draft.prices[0].amount = "19.95".into();
    workspace.projects[0].budgets.push(draft);
    let saved = store.save(1, &workspace).unwrap();
    assert_eq!(saved.data.projects[0].budgets[0].prices[0].amount, "10.05");
    assert_eq!(saved.data.projects[0].budgets[1].prices[0].amount, "19.95");
}

#[test]
fn stores_a_draft_but_rejects_closing_with_missing_prices() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    workspace.projects[0].budgets[0].prices.clear();
    let saved = store.save(0, &workspace).unwrap();

    workspace.projects[0].budgets[0].status = BudgetStatus::Closed;
    let error = store.save(1, &workspace).unwrap_err();
    assert!(error.contains("cerrar"), "{error}");
    assert_eq!(store.load().unwrap(), saved);
}

#[test]
fn leaves_an_unrelated_database_untouched() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("otra.sqlite3");
    let unrelated = Connection::open(&path).unwrap();
    unrelated
        .execute("CREATE TABLE other (id INTEGER)", [])
        .unwrap();

    let error = Store::open(&path).err().unwrap();
    assert!(error.contains("no corresponde"), "{error}");
    let tables: u32 = unrelated
        .query_row(
            "SELECT COUNT(*) FROM sqlite_schema WHERE type = 'table'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(tables, 1);
}

#[test]
fn migrates_v1_and_preserves_module_data_during_budget_save() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let workspace = fixture::workspace();
    let budget_id = &workspace.projects[0].budgets[0].id;
    let original = fixture::legacy_database(&path, &workspace, 1);

    let mut store = Store::open(&path).unwrap();
    assert_eq!(store.load().unwrap(), original);
    let schedule = vec!["2026-11-24"];
    assert_eq!(
        store
            .save_extension(budget_id, "programacion", 1, 0, &schedule)
            .unwrap(),
        1
    );
    assert!(store
        .save_extension(budget_id, "programacion", 1, 0, &schedule)
        .is_err());

    let mut changed = workspace.clone();
    changed.projects[0].name = "Nueva descripción".into();
    store.save(1, &changed).unwrap();
    let module = store
        .load_extension::<Vec<String>>(budget_id, "programacion", 2)
        .unwrap()
        .unwrap();
    assert_eq!(module.version, 1);
    assert_eq!(module.data, schedule);
    assert!(store
        .load_extension::<Vec<String>>(budget_id, "programacion", 1)
        .is_err());

    changed.projects[0].budgets.clear();
    store.save(2, &changed).unwrap();
    let extensions: i32 = store
        .connection
        .query_row("SELECT COUNT(*) FROM budget_extensions", [], |row| {
            row.get(0)
        })
        .unwrap();
    assert_eq!(extensions, 0);
}
