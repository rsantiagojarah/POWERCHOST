use powerchost_domain::{resolved_footer, FooterScope};

use super::fixture;
use crate::Store;

#[test]
fn exchange_preserves_unpriced_footer_resources_and_remaps_links() {
    use powerchost_domain::{FooterLineKind, SubFooter};
    let mut data = fixture::workspace();
    let mut extra = data.resources[0].clone();
    extra.id = "solo-pie".into();
    extra.code = "MAT02".into();
    extra.name = "Gasto de oficina".into();
    data.resources.push(extra);
    let budget = &mut data.projects[0].budgets[0];
    budget.footer = resolved_footer(budget);
    let gg = budget
        .footer
        .lines
        .iter_mut()
        .find(|l| l.variable == "GG")
        .unwrap();
    gg.kind = FooterLineKind::Breakdown;
    gg.formula.clear();
    gg.breakdown = Some(serde_json::from_value(serde_json::json!({"rows":[
        {"id":"r","kind":"resource","code":"MAT01","description":"Insumo de prueba","unit":"m3",
        "quantity":"1","people":"","time":"","participation":"","price":"","resource_id":"recurso-1"}
    ]})).unwrap());
    let mut lines = budget.footer.lines.clone();
    let detail = lines.iter_mut().find_map(|l| l.breakdown.as_mut()).unwrap();
    detail.rows[0].resource_id = Some("solo-pie".into());
    detail.rows[0].code = "MAT02".into();
    budget.footer.sub_footers.push(SubFooter {
        sub_budget_id: budget.sub_budgets[0].id.clone(),
        lines,
    });
    let mut source = Store::open(":memory:").unwrap();
    let saved = source.save(0, &data).unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    assert_eq!(archive.resources.len(), 2);
    let mut target = Store::open(":memory:").unwrap();
    let (imported, _) = target.import_project(0, &archive, None).unwrap();
    let b = &imported.data.projects[0].budgets[0];
    for lines in [&b.footer.lines, &b.footer.sub_footers[0].lines] {
        let row = &lines
            .iter()
            .find_map(|l| l.breakdown.as_ref())
            .unwrap()
            .rows[0];
        let resource = imported
            .data
            .resources
            .iter()
            .find(|r| r.code == row.code)
            .unwrap();
        assert_eq!(row.resource_id.as_ref(), Some(&resource.id));
    }
    assert_eq!(target.load().unwrap(), imported);
}

#[test]
fn saves_and_reopens_custom_footer_lines() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let mut workspace = fixture::workspace();
    let budget = &mut workspace.projects[0].budgets[0];
    budget.footer = resolved_footer(budget);
    budget.footer.lines[0].description = "Costo directo guardado".into();
    budget.footer.scope = FooterScope::SummaryOnly;

    let mut store = Store::open(&path).unwrap();
    store.save(0, &workspace).unwrap();
    drop(store);

    let reopened = Store::open(&path).unwrap().load().unwrap();
    let footer = &reopened.data.projects[0].budgets[0].footer;
    assert_eq!(footer.scope, FooterScope::SummaryOnly);
    assert_eq!(footer.lines[0].description, "Costo directo guardado");
}

#[test]
fn a_legacy_budget_without_footer_json_keeps_the_three_percents() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let workspace = fixture::workspace();
    let mut store = Store::open(&path).unwrap();
    store.save(0, &workspace).unwrap();
    store
        .connection
        .execute("UPDATE budgets SET footer_json = NULL", [])
        .unwrap();
    drop(store);

    let reopened = Store::open(&path).unwrap().load().unwrap();
    let footer = &reopened.data.projects[0].budgets[0].footer;
    assert_eq!(footer.overhead_percent, "10.00");
    assert!(footer.lines.is_empty());
}

#[test]
fn v5_migration_and_footer_edit_preserve_the_polynomial_formula_and_its_version() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("powerchost.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let original = store.save(0, &fixture::workspace()).unwrap();
    let budget = &original.data.projects[0].budgets[0];
    let formulas = serde_json::json!([{
        "id": "formula-calzada",
        "definition": {
            "name": "Calzada",
            "sub_budget_ids": [budget.sub_budgets[0].id],
            "groups": [],
            "monomials": [{"symbol": "C", "indices": ["21"]}],
            "overhead_profit_index": null
        }
    }]);
    // La única diferencia de esquema entre v5 y v6 es la columna footer_json.
    store
        .connection
        .execute_batch("ALTER TABLE budgets DROP COLUMN footer_json; PRAGMA user_version = 5;")
        .unwrap();
    for version in 0..2 {
        store
            .save_extension(
                &budget.id,
                "formulas",
                original.revision,
                version,
                &formulas,
            )
            .unwrap();
    }
    drop(store);

    let check_formula = |store: &Store, revision| {
        let extension = store
            .load_extension::<serde_json::Value>(&budget.id, "formulas", revision)
            .unwrap()
            .unwrap();
        assert_eq!(extension.version, 2);
        assert_eq!(extension.data, formulas);
    };
    let mut migrated = Store::open(&path).unwrap();
    let schema: u32 = migrated
        .connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .unwrap();
    assert_eq!(schema, 6);
    let mut snapshot = migrated.load().unwrap();
    assert_eq!(snapshot, original);
    check_formula(&migrated, snapshot.revision);

    let revised = &mut snapshot.data.projects[0].budgets[0];
    revised.footer = resolved_footer(revised);
    let gg = revised
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "GG")
        .unwrap();
    gg.description = "Gastos generales de calzada".into();
    gg.ignore_in_polynomial = true;
    let saved = migrated.save(snapshot.revision, &snapshot.data).unwrap();
    drop(migrated);

    let reopened = Store::open(&path).unwrap();
    let restored = reopened.load().unwrap();
    assert_eq!(restored.revision, original.revision + 1);
    assert_eq!(restored, saved);
    assert_eq!(
        restored.data.projects[0].budgets[0].footer,
        snapshot.data.projects[0].budgets[0].footer
    );
    check_formula(&reopened, restored.revision);
}
