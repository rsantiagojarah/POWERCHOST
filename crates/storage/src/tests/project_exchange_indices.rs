use super::fixture;
use crate::Store;
use powerchost_domain::UnifiedIndex;

#[test]
fn project_exchange_keeps_referenced_custom_indices_and_rejects_conflicting_names() {
    let mut source = Store::open(":memory:").unwrap();
    let mut data = fixture::workspace();
    data.resources[0].code = "96-00001".into();
    data.resources[0].unified_index = Some("96".into());
    data.catalogs.unified_indices = vec![
        UnifiedIndex {
            code: "96".into(),
            name: "Especialidad local".into(),
            source: "custom".into(),
        },
        UnifiedIndex {
            code: "97".into(),
            name: "No usado".into(),
            source: "custom".into(),
        },
    ];
    let saved = source.save(0, &data).unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    assert_eq!(archive.catalogs.unified_indices.len(), 1);
    assert_eq!(archive.catalogs.unified_indices[0].code, "96");

    let mut target = Store::open(":memory:").unwrap();
    let (imported, _) = target.import_project(0, &archive, None).unwrap();
    assert_eq!(
        imported.data.catalogs.unified_indices[0].name,
        "Especialidad local"
    );
    assert_eq!(target.load().unwrap(), imported);

    let mut conflict = Store::open(":memory:").unwrap();
    let mut existing = fixture::workspace();
    existing.catalogs.unified_indices.push(UnifiedIndex {
        code: "96".into(),
        name: "Otro nombre".into(),
        source: "custom".into(),
    });
    let before = conflict.save(0, &existing).unwrap();
    assert!(conflict
        .import_project(before.revision, &archive, None)
        .unwrap_err()
        .contains("96"));
    assert_eq!(conflict.load().unwrap(), before);
}

#[test]
fn project_exchange_uses_only_real_unified_index_references() {
    let mut source = Store::open(":memory:").unwrap();
    let mut data = fixture::workspace();
    data.resources[0].code = "96-CEMENTO".into();
    data.resources[0].unified_index = Some("47".into());
    data.catalogs.unified_indices.push(UnifiedIndex {
        code: "96".into(),
        name: "No usado".into(),
        source: "custom".into(),
    });
    let saved = source.save(0, &data).unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    assert!(archive.catalogs.unified_indices.is_empty());

    let mut padded = saved.data;
    padded.resources[0].code = "96-00001".into();
    let updated = source.save(saved.revision, &padded).unwrap();
    let archive = source.export_project("obra-1", updated.revision).unwrap();
    assert_eq!(archive.catalogs.unified_indices[0].code, "96");

    let mut padded = updated.data;
    padded.resources[0].code = "9-00001".into();
    padded.catalogs.unified_indices = vec![UnifiedIndex {
        code: "09".into(),
        name: "Prefijo no válido".into(),
        source: "custom".into(),
    }];
    let updated = source.save(updated.revision, &padded).unwrap();
    let archive = source.export_project("obra-1", updated.revision).unwrap();
    assert!(archive.catalogs.unified_indices.is_empty());

    let mut padded = updated.data;
    padded.resources[0].code = "MAT01".into();
    padded.resources[0].unified_index = Some("0".into());
    padded.catalogs.unified_indices = vec![UnifiedIndex {
        code: "00".into(),
        name: "Índice propio".into(),
        source: "custom".into(),
    }];
    let updated = source.save(updated.revision, &padded).unwrap();
    let archive = source.export_project("obra-1", updated.revision).unwrap();
    assert_eq!(archive.catalogs.unified_indices[0].code, "00");
}
