use super::*;
use powerchost_domain::{TitleCatalog, TitleCatalogAction};

fn create(id: &str) -> TitleCatalogAction {
    TitleCatalogAction::Create {
        id: id.into(),
        name: format!("Título {id}"),
    }
}

#[test]
fn title_catalog_crud_reopens_without_changing_existing_budgets() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("catalog.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let mut original = fixture::workspace();
    original.projects[0].budgets[0].status = BudgetStatus::Closed;
    let before = store.save(0, &original).unwrap();
    let receipt = store
        .update_title_catalog(before.revision, create("a"))
        .unwrap();
    let mut expected = before.clone();
    expected.revision = receipt.revision;
    expected.data.catalogs.titles = receipt.catalog;
    assert_eq!(store.load().unwrap(), expected);
    let receipt = store
        .update_title_catalog(
            expected.revision,
            TitleCatalogAction::Update {
                id: "a".into(),
                name: "Título renombrado".into(),
            },
        )
        .unwrap();
    assert_eq!(receipt.catalog.entries[0].code, "00001");
    assert_eq!(receipt.catalog.entries[0].name, "Título renombrado");
    drop(store);
    let mut store = Store::open(&path).unwrap();
    let loaded = store.load().unwrap();
    assert_eq!(loaded.data.projects, before.data.projects);
    assert_eq!(loaded.data.resources, before.data.resources);
    assert_eq!(loaded.data.catalogs.titles, receipt.catalog);
    let receipt = store
        .update_title_catalog(
            loaded.revision,
            TitleCatalogAction::Remove { id: "a".into() },
        )
        .unwrap();
    assert!(receipt.catalog.entries.is_empty());
    assert_eq!(store.load().unwrap().data.projects, before.data.projects);
}

#[test]
fn title_catalog_revision_conflict_keeps_data_and_sequence() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("catalog.sqlite3");
    let mut first = Store::open(&path).unwrap();
    let mut second = Store::open(&path).unwrap();
    let before = second.load().unwrap();
    first
        .update_title_catalog(before.revision, create("a"))
        .unwrap();
    let saved = first.load().unwrap();
    assert!(second
        .update_title_catalog(before.revision, create("b"))
        .unwrap_err()
        .contains("desactualizada"));
    assert_eq!(second.load().unwrap(), saved);
    let next = second
        .update_title_catalog(saved.revision, create("b"))
        .unwrap();
    assert_eq!(next.catalog.entries[1].code, "00002");
}

#[test]
fn title_catalog_write_failure_rolls_back_payload_revision_and_sequence() {
    let mut store = Store::open(":memory:").unwrap();
    let before = store.load().unwrap();
    store
        .connection
        .execute_batch(
            "CREATE TEMP TRIGGER fail_catalog_revision BEFORE UPDATE ON workspace_version
        BEGIN SELECT RAISE(ABORT, 'Fallo de revisión de prueba'); END;",
        )
        .unwrap();
    assert!(store
        .update_title_catalog(before.revision, create("a"))
        .is_err());
    assert_eq!(store.load().unwrap(), before);
    store
        .connection
        .execute_batch("DROP TRIGGER fail_catalog_revision;")
        .unwrap();
    let receipt = store
        .update_title_catalog(before.revision, create("a"))
        .unwrap();
    assert_eq!(receipt.catalog.entries[0].code, "00001");
}

#[test]
fn title_catalog_old_payload_and_legacy_save_preserve_the_catalog() {
    let mut store = Store::open(":memory:").unwrap();
    assert_eq!(
        store.load().unwrap().data.catalogs.titles,
        TitleCatalog::default()
    );
    let receipt = store.update_title_catalog(0, create("a")).unwrap();
    let mut old_client = store.load().unwrap().data;
    old_client.catalogs.titles = TitleCatalog::default();
    let saved = store.save(receipt.revision, &old_client).unwrap();
    assert_eq!(saved.data.catalogs.titles, receipt.catalog);
}
