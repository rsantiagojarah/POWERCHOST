use std::fs;

use powerchost_domain::Project;
use powerchost_storage::{ArchiveExtension, ProjectArchive};
use serde_json::json;

use super::{read, write, MAX_BYTES};

fn archive() -> ProjectArchive {
    ProjectArchive {
        format: "powerchost.project".into(),
        version: 1,
        project: Project {
            id: "obra".into(),
            group_number: None,
            name: "Obra áéñ".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            budgets: vec![],
            settings: None,
        },
        resources: vec![],
        catalogs: Default::default(),
        extensions: vec![],
    }
}

#[test]
fn native_file_round_trip_and_replacement_are_real_and_lossless() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("obra.POWERCHOST");
    write(&path, &archive()).unwrap();
    assert_eq!(read(&path).unwrap().project.name, "Obra áéñ");
    let mut next = archive();
    next.project.name = "Otra obra".into();
    write(&path, &next).unwrap();
    assert_eq!(read(&path).unwrap().project.name, "Otra obra");
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
}

#[test]
fn invalid_excessive_truncated_and_non_native_files_are_rejected() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("obra.powerchost");
    for bytes in [b"{}".as_slice(), b"{\"format\":", b"SQLite format 3\0"] {
        fs::write(&path, bytes).unwrap();
        assert!(read(&path).is_err());
    }
    let file = fs::File::create(&path).unwrap();
    file.set_len(MAX_BYTES + 1).unwrap();
    drop(file);
    assert!(read(&path).unwrap_err().contains("64 MiB"));
    assert!(read(&dir.path().join("base.sqlite3")).is_err());
    assert!(write(&dir.path().join("base.sqlite3"), &archive()).is_err());
}

#[test]
fn failed_export_preserves_the_existing_file_and_removes_temporary_files() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("obra.powerchost");
    write(&path, &archive()).unwrap();
    let original = fs::read(&path).unwrap();
    let mut bad = archive();
    bad.version = 99;
    assert!(write(&path, &bad).is_err());
    assert_eq!(fs::read(&path).unwrap(), original);
    let occupied = dir.path().join("ocupado.powerchost");
    fs::create_dir(&occupied).unwrap();
    fs::write(occupied.join("dato"), "conservar").unwrap();
    assert!(write(&occupied, &archive()).is_err());
    assert_eq!(
        fs::read_to_string(occupied.join("dato")).unwrap(),
        "conservar"
    );
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 2);
}

#[test]
fn module_deserialization_rejects_bad_formulas_and_programming() {
    let mut value = archive();
    for (feature, payload) in [
        ("formulas", json!([{"id":"formula"}])),
        ("programacion", json!({"basis":null,"schedule":null})),
    ] {
        value.extensions = vec![ArchiveExtension {
            budget_id: "revision".into(),
            feature: feature.into(),
            payload,
        }];
        assert!(super::super::validate_modules(&value).is_err());
    }
}

#[test]
fn modules_are_validated_before_import_and_valid_programming_is_rebound() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("modulos.powerchost");
    let database = dir.path().join("destino.sqlite3");
    let mut value = archive();
    value.project.budgets.push(serde_json::from_value(json!({
        "id":"revision","name":"Inicial","currency":"PEN","status":"draft","workday_hours":"8",
        "sub_budgets":[],"prices":[],"analyses":[],"footer":{"overhead_percent":"0","profit_percent":"0","tax_percent":"0"}
    })).unwrap());
    value.extensions = vec![ArchiveExtension {
        budget_id: "revision".into(),
        feature: "programacion".into(),
        payload: json!({"basis":{"workday_hours":"8","items":[{"id":"old-node","quantity":"1","productivity":"8"}]},"export_token":"externo",
            "schedule":{"budget_id":"revision","tasks":[{"node_id":"old-node","start":"2026-12-14","finish":"2026-12-14","duration_minutes":60,"days":[{"date":"2026-12-14","minutes":60}]}]}}),
    }];
    write(&file, &value).unwrap();
    let result = super::super::import_file(&database, &file, 0, None).unwrap();
    let id = &result.stored.data.projects[0].budgets[0].id;
    let store = powerchost_storage::Store::open(&database).unwrap();
    let programming = store
        .load_extension::<serde_json::Value>(id, "programacion", result.stored.revision)
        .unwrap()
        .unwrap();
    assert_eq!(programming.data["schedule"]["budget_id"], id.as_str());
    assert!(programming.data["export_token"].is_null());
    let before = store.load().unwrap();
    value.extensions[0].payload = json!({"basis":null,"schedule":null});
    fs::write(&file, serde_json::to_vec(&value).unwrap()).unwrap();
    assert!(super::super::import_file(&database, &file, before.revision, None).is_err());
    assert_eq!(store.load().unwrap(), before);
}
