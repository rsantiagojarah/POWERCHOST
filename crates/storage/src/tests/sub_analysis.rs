use super::fixture;
use crate::Store;
use powerchost_domain::{Component, ComponentMode};

fn workspace_with_sub_analysis() -> powerchost_domain::Workspace {
    let mut data = fixture::workspace();
    let budget = &mut data.projects[0].budgets[0];
    let mut child = budget.analyses[0].clone();
    child.id = "apu-hijo".into();
    child.name = "Preparación de mezcla".into();
    child.components[0].id = "aporte-hijo".into();
    budget.analyses[0].components.push(Component {
        id: "subpartida".into(),
        resource_id: String::new(),
        sub_analysis_id: Some(child.id.clone()),
        mode: ComponentMode::Quantity,
        factor: "0.5".into(),
    });
    // Parent deliberately precedes child to check deferred foreign key.
    budget.analyses.push(child);
    data
}

#[test]
fn migrates_v4_components_without_losing_rows() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("v4.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    fixture::downgrade_components(&store);
    store
        .connection
        .execute_batch("ALTER TABLE budgets DROP COLUMN footer_json; PRAGMA user_version = 4;")
        .unwrap();
    drop(store);
    let reopened = Store::open(&path).unwrap();
    assert_eq!(reopened.load().unwrap(), saved);
    assert_eq!(
        reopened
            .connection
            .pragma_query_value::<u32, _>(None, "user_version", |r| r.get(0))
            .unwrap(),
        6
    );
}

#[test]
fn nested_analyses_survive_save_reopen_and_native_exchange() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("obra.sqlite3");
    let mut source = Store::open(&path).unwrap();
    let saved = source.save(0, &workspace_with_sub_analysis()).unwrap();
    drop(source);
    let reopened = Store::open(&path).unwrap();
    assert_eq!(reopened.load().unwrap(), saved);
    let archive = reopened.export_project("obra-1", saved.revision).unwrap();
    assert_eq!(archive.version, 2);
    assert_eq!(archive.resources.len(), 1);
    let mut mislabeled = archive.clone();
    mislabeled.version = 1;
    assert!(mislabeled.validate().is_err());
    let mut target = Store::open(":memory:").unwrap();
    let (imported, _) = target.import_project(0, &archive, None).unwrap();
    assert_eq!(target.load().unwrap(), imported);
    let budget = &imported.data.projects[0].budgets[0];
    assert_eq!(
        budget.analyses[0].components[1].sub_analysis_id.as_deref(),
        Some("apu-hijo")
    );
    assert_eq!(budget.analyses[0].components[1].resource_id, "");
    assert_eq!(budget.analyses[0].components[1].factor, "0.5");
    let original = &saved.data.projects[0].budgets[0];
    let previous = powerchost_domain::calculate_budget(original, &saved.data.resources).unwrap();
    let imported_totals =
        powerchost_domain::calculate_budget(budget, &imported.data.resources).unwrap();
    assert_eq!(previous.direct_cost, imported_totals.direct_cost);
    let previous_resources = powerchost_domain::consolidate_resources(original, &previous).unwrap();
    let imported_resources =
        powerchost_domain::consolidate_resources(budget, &imported_totals).unwrap();
    assert_eq!(previous_resources.len(), imported_resources.len());
    for (before, after) in previous_resources.iter().zip(&imported_resources) {
        assert_eq!(before.quantity, after.quantity);
        assert_eq!(before.amount, after.amount);
        assert_eq!(before.rounded_amount, after.rounded_amount);
        let old = saved
            .data
            .resources
            .iter()
            .find(|r| r.id == before.resource_id)
            .unwrap();
        let new = imported
            .data
            .resources
            .iter()
            .find(|r| r.id == after.resource_id)
            .unwrap();
        assert_eq!(old.code, new.code);
    }
}

#[test]
fn registering_graph_is_atomic_and_supports_children_after_parent() {
    let mut store = Store::open(":memory:").unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    let request = &saved.data.projects[0];
    let budget = &request.budgets[0];
    let mut graph = workspace_with_sub_analysis()
        .projects
        .remove(0)
        .budgets
        .remove(0)
        .analyses;
    graph[0].id = "nueva-raiz".into();
    store
        .connection
        .execute_batch(
            "CREATE TEMP TRIGGER fail_graph BEFORE INSERT ON analyses
         WHEN NEW.id = 'apu-hijo' BEGIN SELECT RAISE(ABORT, 'fallo grafo'); END;",
        )
        .unwrap();
    assert!(store
        .register_analysis_graph(saved.revision, request, &budget.id, &graph, None)
        .unwrap_err()
        .contains("fallo grafo"));
    assert_eq!(store.load().unwrap(), saved);
    store
        .connection
        .execute_batch("DROP TRIGGER fail_graph")
        .unwrap();
    let result = store
        .register_analysis_graph(saved.revision, request, &budget.id, &graph, None)
        .unwrap();
    assert_eq!(result.revision, saved.revision + 1);
    assert_eq!(store.load().unwrap(), result);
    let stored = &result.data.projects[0].budgets[0].analyses;
    assert!(stored
        .iter()
        .any(|a| a.id == "nueva-raiz"
            && a.components[1].sub_analysis_id.as_deref() == Some("apu-hijo")));
    assert!(stored.iter().any(|a| a.id == "apu-hijo"));
    let retried = store
        .register_analysis_graph(saved.revision, request, &budget.id, &graph, None)
        .unwrap();
    assert_eq!(retried, result);
    let mut altered = graph.clone();
    altered[1].name = "Incompatible".into();
    assert!(store
        .register_analysis_graph(saved.revision, request, &budget.id, &altered, None)
        .is_err());
    let next = store.save(result.revision, &result.data).unwrap();
    assert!(store
        .register_analysis_graph(saved.revision, request, &budget.id, &graph, None)
        .is_err());
    assert_eq!(store.load().unwrap(), next);
}

#[test]
fn graph_missing_descendants_and_closed_revision_leave_data_unchanged() {
    let mut store = Store::open(":memory:").unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    let request = &saved.data.projects[0];
    let budget = &request.budgets[0];
    let mut parent = workspace_with_sub_analysis()
        .projects
        .remove(0)
        .budgets
        .remove(0)
        .analyses
        .remove(0);
    parent.id = "nueva-raiz".into();
    assert!(store
        .register_analysis_graph(saved.revision, request, &budget.id, &[parent], None)
        .is_err());
    assert_eq!(store.load().unwrap(), saved);
    let mut closed = saved.data.clone();
    closed.projects[0].budgets[0].status = powerchost_domain::BudgetStatus::Closed;
    let saved_closed = store.save(saved.revision, &closed).unwrap();
    let mut graph = workspace_with_sub_analysis()
        .projects
        .remove(0)
        .budgets
        .remove(0)
        .analyses;
    graph[0].id = "raiz-nueva".into();
    graph[1].id = "hijo-nuevo".into();
    graph[0].components[1].sub_analysis_id = Some("hijo-nuevo".into());
    let project = &saved_closed.data.projects[0];
    assert!(store
        .register_analysis_graph(
            saved_closed.revision,
            project,
            &project.budgets[0].id,
            &graph,
            None
        )
        .unwrap_err()
        .contains("solo admite consulta"));
    assert_eq!(store.load().unwrap(), saved_closed);
}

#[test]
fn closing_subanalysis_with_unrepresentable_leaf_quantity_is_rejected() {
    let mut store = Store::open(":memory:").unwrap();
    let mut data = workspace_with_sub_analysis();
    let budget = &mut data.projects[0].budgets[0];
    budget.prices[0].amount = "0".into();
    budget.analyses[0]
        .components
        .retain(|c| c.sub_analysis_id.is_some());
    budget.analyses[0].components[0].factor = "1000000000000000".into();
    let mut leaf = budget.analyses[1].clone();
    leaf.id = "apu-hoja".into();
    budget.analyses[1].components = vec![Component {
        id: "enlace".into(),
        resource_id: String::new(),
        sub_analysis_id: Some(leaf.id.clone()),
        mode: ComponentMode::Quantity,
        factor: "1000000000000000".into(),
    }];
    leaf.components[0].mode = ComponentMode::Quantity;
    leaf.components[0].factor = "1".into();
    budget.analyses.push(leaf);
    let saved = store.save(0, &data).unwrap();
    let mut archive = store
        .export_project(&saved.data.projects[0].id, saved.revision)
        .unwrap();
    archive.project.budgets[0].status = powerchost_domain::BudgetStatus::Closed;
    let mut destination = Store::open(":memory:").unwrap();
    assert!(destination.import_project(0, &archive, None).is_err());
    assert!(destination.load().unwrap().data.projects.is_empty());
    data.projects[0].budgets[0].status = powerchost_domain::BudgetStatus::Closed;
    assert!(store.save(saved.revision, &data).is_err());
    assert_eq!(store.load().unwrap(), saved);
}
