use std::sync::{Arc, Barrier};

use powerchost_domain::{Analysis, AnalysisOrigin, BudgetStatus};

use crate::Store;

use super::fixture;

fn new_analysis(id: &str) -> Analysis {
    let mut analysis = fixture::workspace()
        .projects
        .remove(0)
        .budgets
        .remove(0)
        .analyses
        .remove(0);
    analysis.id = id.into();
    analysis.name = format!("Análisis {id}");
    analysis
}

#[test]
fn v2_keeps_closed_revisions_extension_data_and_links() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("powerchost.sqlite3");
    let mut data = fixture::workspace();
    let project = &mut data.projects[0];
    project.budgets[0].status = BudgetStatus::Closed;
    let mut revision = project.budgets[0].clone();
    revision.id = "revision-2".into();
    revision.status = BudgetStatus::Draft;
    revision.analyses[0].name = "Edición nueva".into();
    project.budgets.push(revision);
    let expected = fixture::legacy_database(&path, &data, 2);

    let mut store = Store::open(&path).unwrap();
    let migrated = store.load().unwrap();
    assert_eq!(migrated, expected);
    let project = &migrated.data.projects[0];
    assert_eq!(project.group_number, Some(1));
    let original = &project.budgets[0];
    assert_eq!(
        original.analyses[0].code,
        project.budgets[1].analyses[0].code
    );
    assert_eq!(
        store
            .load_extension::<Vec<String>>(&original.id, "programacion", 1)
            .unwrap()
            .unwrap()
            .data,
        ["2026-11-24"]
    );
    let error = store
        .register_analysis(1, project, &original.id, &new_analysis("otro"))
        .unwrap_err();
    assert!(error.contains("presupuesto cerrado"), "{error}");
    drop(store);
    assert_eq!(Store::open(&path).unwrap().load().unwrap(), migrated);
}

#[test]
fn registers_only_the_analysis_and_keeps_it_without_inserting_a_node() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("powerchost.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let original = store.save(0, &fixture::workspace()).unwrap();
    let mut pending = original.data.projects[0].clone();
    pending.name = "Nombre aún pendiente".into();
    pending.budgets[0].prices[0].amount = "21".into();
    pending.budgets[0].sub_budgets[0].nodes[0].quantity = "12".into();
    let budget_id = &pending.budgets[0].id;
    let mut analysis = new_analysis("catalogado");
    analysis.own_code = "APU-MIO".into();
    analysis.code = Some(17);
    let saved = store
        .register_analysis(1, &pending, budget_id, &analysis)
        .unwrap();
    let mut expected = original.data;
    analysis.code = Some(2);
    expected.projects[0].budgets[0]
        .analyses
        .push(analysis.clone());
    assert_eq!(saved.data, expected);
    assert_eq!(saved.revision, 2);
    drop(store);

    let mut reopened = Store::open(&path).unwrap();
    assert_eq!(reopened.load().unwrap(), saved);
    assert_eq!(
        reopened
            .register_analysis(1, &pending, budget_id, &analysis)
            .unwrap(),
        saved
    );
    assert_eq!(
        reopened
            .register_analysis(2, &pending, budget_id, &analysis)
            .unwrap(),
        saved
    );

    let mut other_change = saved.data.clone();
    other_change.projects[0].location = "Cusco".into();
    let updated = reopened.save(2, &other_change).unwrap();
    let stale = reopened
        .register_analysis(1, &pending, budget_id, &analysis)
        .unwrap_err();
    assert!(stale.contains("desactualizada"), "{stale}");
    assert_eq!(reopened.load().unwrap(), updated);
}

#[test]
fn catalog_entry_bootstraps_only_its_unsaved_revision_and_subbudget_shell() {
    let source = fixture::workspace();
    let mut store = Store::open(":memory:").unwrap();
    let mut base = source.clone();
    base.projects.clear();
    store.save(0, &base).unwrap();
    let mut project = source.projects[0].clone();
    let mut unused = project.budgets[0].clone();
    unused.id = "sin-guardar".into();
    project.budgets.push(unused);
    let budget_id = &project.budgets[0].id;
    let saved = store
        .register_analysis(1, &project, budget_id, &new_analysis("nuevo"))
        .unwrap();
    let project = &saved.data.projects[0];
    assert_eq!(project.group_number, Some(1));
    assert_eq!(project.budgets.len(), 1);
    let budget = &project.budgets[0];
    assert_eq!(budget.analyses.len(), 1);
    assert_eq!(budget.analyses[0].code, Some(1));
    assert_eq!(budget.sub_budgets.len(), 1);
    assert!(budget.sub_budgets[0].nodes.is_empty());
    assert!(budget.prices.is_empty());
    assert_eq!(store.load().unwrap(), saved);
}

#[test]
fn same_origin_reuses_the_local_copy_after_local_edits() {
    let mut store = Store::open(":memory:").unwrap();
    let original = store.save(0, &fixture::workspace()).unwrap();
    let project = &original.data.projects[0];
    let budget_id = &project.budgets[0].id;
    let mut foreign = new_analysis("primera-copia");
    foreign.origin = Some(AnalysisOrigin {
        project_id: "otra-obra".into(),
        analysis_id: "apu-externo".into(),
    });
    let saved = store
        .register_analysis(1, project, budget_id, &foreign)
        .unwrap();
    let mut changed = saved.data;
    changed.projects[0].budgets[0].analyses[1].name = "Cambio local".into();
    let edited = store.save(2, &changed).unwrap();

    let mut retry = foreign.clone();
    retry.id = "segundo-intento".into();
    retry.name = "Cambio en el origen".into();
    let reused = store
        .register_analysis(3, project, budget_id, &retry)
        .unwrap();
    assert_eq!(reused, edited);
    let analyses = &reused.data.projects[0].budgets[0].analyses;
    assert_eq!(analyses[1].name, "Cambio local");
    assert_eq!(analyses[1].origin, foreign.origin);

    changed.projects[0].budgets[0].analyses.push(retry);
    let duplicate = store.save(3, &changed).unwrap_err();
    assert!(duplicate.contains("ya tiene una copia"), "{duplicate}");
    assert_eq!(store.load().unwrap(), reused);
}

#[test]
fn the_same_analysis_id_in_another_work_receives_its_own_number() {
    let mut store = Store::open(":memory:").unwrap();
    let mut data = store.save(0, &fixture::workspace()).unwrap().data;
    let mut copy = data.projects[0].clone();
    copy.id = "obra-2".into();
    copy.budgets[0].id = "presupuesto-2".into();
    data.projects.push(copy);
    let saved = store.save(1, &data).unwrap();
    let projects = &saved.data.projects;
    assert_eq!(projects[0].group_number, Some(1));
    assert_eq!(projects[1].group_number, Some(2));
    assert_eq!(projects[0].budgets[0].analyses[0].code, Some(1));
    assert_eq!(projects[1].budgets[0].analyses[0].code, Some(2));
    assert_eq!(
        projects[0].budgets[0].sub_budgets,
        projects[1].budgets[0].sub_budgets
    );
}

#[test]
fn concurrent_registrations_preserve_both_distinct_numbers_after_retry() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("powerchost.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let saved = store.save(0, &fixture::workspace()).unwrap();
    let project = &saved.data.projects[0];
    let budget_id = &project.budgets[0].id;
    let barrier = Arc::new(Barrier::new(2));

    let results = std::thread::scope(|scope| {
        let handles = ["simultáneo-1", "simultáneo-2"].map(|id| {
            let barrier = Arc::clone(&barrier);
            let path = &path;
            scope.spawn(move || {
                let contender = Store::open(path);
                barrier.wait();
                let mut contender = contender.unwrap();
                (
                    id,
                    contender.register_analysis(1, project, budget_id, &new_analysis(id)),
                )
            })
        });
        handles.map(|handle| handle.join().unwrap())
    });
    assert_eq!(
        results.iter().filter(|(_, result)| result.is_ok()).count(),
        1
    );
    let (id, error) = results
        .into_iter()
        .find_map(|(id, result)| result.err().map(|error| (id, error)))
        .unwrap();
    assert!(error.contains("desactualizada"), "{error}");

    let saved = store
        .register_analysis(2, project, budget_id, &new_analysis(id))
        .unwrap();
    let numbers: Vec<_> = saved.data.projects[0].budgets[0]
        .analyses
        .iter()
        .map(|analysis| analysis.code)
        .collect();
    assert_eq!(numbers, [Some(1), Some(2), Some(3)]);
    assert_eq!(store.load().unwrap(), saved);
}
