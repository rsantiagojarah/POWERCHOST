use super::fixture;
use crate::Store;

#[test]
fn native_project_export_and_repeated_import_preserve_values_and_existing_data() {
    let mut source = Store::open(":memory:").unwrap();
    let saved = source.save(0, &fixture::workspace()).unwrap();
    let original = &saved.data.projects[0];
    let archive = source.export_project(&original.id, saved.revision).unwrap();
    assert_eq!(archive.format, "powerchost.project");
    assert_eq!(archive.version, 1);
    assert_eq!(source.load().unwrap(), saved);
    let bytes = serde_json::to_vec(&archive).unwrap();
    let archive = serde_json::from_slice(&bytes).unwrap();
    let mut target = Store::open(":memory:").unwrap();
    let existing = target.save(0, &fixture::workspace()).unwrap();
    let (first, first_id) = target
        .import_project(existing.revision, &archive, None)
        .unwrap();
    let (second, second_id) = target
        .import_project(first.revision, &archive, None)
        .unwrap();
    assert_ne!(first_id, second_id);
    assert_ne!(first_id, original.id);
    assert_eq!(second.data.projects[0], existing.data.projects[0]);
    assert_eq!(second.data.resources, existing.data.resources);
    let a = second
        .data
        .projects
        .iter()
        .find(|project| project.id == first_id)
        .unwrap();
    let b = second
        .data
        .projects
        .iter()
        .find(|project| project.id == second_id)
        .unwrap();
    assert_ne!(a.name, b.name);
    for (source, imported) in original.budgets.iter().zip(&a.budgets) {
        assert_ne!(source.id, imported.id);
        assert_eq!(source.sub_budgets, imported.sub_budgets);
        assert_eq!(source.prices, imported.prices);
        assert_eq!(source.footer, imported.footer);
        assert_eq!(source.status, imported.status);
    }
    assert_eq!(target.load().unwrap(), second);
}

#[test]
fn native_import_errors_leave_the_database_and_revision_unchanged() {
    let mut store = Store::open(":memory:").unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    let archive = store
        .export_project(&saved.data.projects[0].id, saved.revision)
        .unwrap();
    for kind in 0..4 {
        let mut bad = archive.clone();
        match kind {
            0 => bad.version = 99,
            1 => bad.resources.clear(),
            2 => bad.resources[0].name.push_str(" diferente"),
            _ => bad.format = "otra aplicación".into(),
        }
        assert!(store.import_project(saved.revision, &bad, None).is_err());
        assert_eq!(store.load().unwrap(), saved);
    }
    assert!(store
        .import_project(saved.revision + 1, &archive, None)
        .is_err());
    assert!(store
        .import_project(saved.revision, &archive, Some("missing-folder"))
        .is_err());
    assert_eq!(store.load().unwrap(), saved);
}
