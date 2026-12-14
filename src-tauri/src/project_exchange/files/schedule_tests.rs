use serde_json::json;

#[test]
fn project_exchange_rejects_inconsistent_schedules_atomically_but_preserves_valid_stale_ones() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("schedule.powerchost");
    let database = dir.path().join("target.sqlite3");
    let store = powerchost_storage::Store::open(&database).unwrap();
    let before = store.load().unwrap();
    let base = json!({"format":"powerchost.project","version":1,"resources":[],"catalogs":{},
        "project":{"id":"obra","name":"Obra","client":"","location":"","folder_id":null,
            "budgets":[{"id":"r1","name":"Inicial","currency":"PEN","status":"draft","workday_hours":"8",
                "sub_budgets":[],"analyses":[],"prices":[],"footer":{"overhead_percent":"0","profit_percent":"0","tax_percent":"0"}}]},
        "extensions":[{"budget_id":"r1","feature":"programacion","payload":{
            "basis":{"workday_hours":"8","items":[{"id":"old-node","quantity":"1","productivity":"8"}]},
            "export_token":"live","schedule":{"budget_id":"r1","tasks":[{
                "node_id":"old-node","start":"2026-12-14","finish":"2026-12-14","duration_minutes":60,
                "days":[{"date":"2026-12-14","minutes":60}]}]}}}]});
    for case in 0..18 {
        let mut bad = base.clone();
        let payload = &mut bad["extensions"][0]["payload"];
        match case {
            0 => payload["schedule"]["tasks"][0]["start"] = json!("2026-02-30"),
            1 => payload["schedule"]["tasks"][0]["node_id"] = json!("foreign"),
            2 => payload["schedule"]["tasks"][0]["days"] = json!([]),
            3 => payload["schedule"]["tasks"] = json!([]),
            4 => {
                let task = payload["schedule"]["tasks"][0].clone();
                payload["schedule"]["tasks"]
                    .as_array_mut()
                    .unwrap()
                    .push(task);
            }
            5 => {
                let item = payload["basis"]["items"][0].clone();
                payload["basis"]["items"].as_array_mut().unwrap().push(item);
            }
            6 => {
                payload["basis"]["items"] = json!([]);
                payload["schedule"]["tasks"] = json!([]);
            }
            7 => payload["basis"]["workday_hours"] = json!("texto"),
            8 => payload["basis"]["workday_hours"] = json!("0"),
            9 => payload["basis"]["workday_hours"] = json!("25"),
            10 => payload["basis"]["items"][0]["quantity"] = json!("-1"),
            11 => payload["basis"]["items"][0]["productivity"] = json!("texto"),
            12 => payload["basis"]["items"][0]["productivity"] = json!("0"),
            13 => payload["basis"]["items"][0]["productivity"] = serde_json::Value::Null,
            14 => {
                payload["schedule"] = serde_json::Value::Null;
                let item = payload["basis"]["items"][0].clone();
                payload["basis"]["items"].as_array_mut().unwrap().push(item);
            }
            15 => {
                payload["basis"]["items"][0]["quantity"] =
                    json!("999999999999999999999999999999999999999")
            }
            16 => {
                payload["basis"]["items"][0]["quantity"] = json!("0");
                payload["basis"]["items"][0]["productivity"] = json!("-1");
            }
            _ => payload["basis"]["workday_hours"] = json!("24.000000000000000000000000000001"),
        }
        std::fs::write(&path, serde_json::to_vec(&bad).unwrap()).unwrap();
        assert!(
            super::super::import_file(&database, &path, 0, None).is_err(),
            "case {case}"
        );
        assert_eq!(store.load().unwrap(), before);
    }
    std::fs::write(&path, serde_json::to_vec(&base).unwrap()).unwrap();
    let imported = super::super::import_file(&database, &path, 0, None).unwrap();
    assert_eq!(
        imported.stored.revision, 1,
        "Un cronograma íntegro obsoleto se conserva sin aplicarlo al presupuesto actual"
    );
    let mut zero = base;
    zero["extensions"][0]["payload"]["basis"]["items"][0]["quantity"] = json!("0");
    zero["extensions"][0]["payload"]["basis"]["items"][0]["productivity"] = serde_json::Value::Null;
    zero["extensions"][0]["payload"]["schedule"]["tasks"][0]["duration_minutes"] = json!(0);
    zero["extensions"][0]["payload"]["schedule"]["tasks"][0]["days"] = json!([]);
    std::fs::write(&path, serde_json::to_vec(&zero).unwrap()).unwrap();
    assert!(
        super::super::import_file(&database, &path, imported.stored.revision, None).is_ok(),
        "Un hito de metrado cero sin APU es válido"
    );
}
