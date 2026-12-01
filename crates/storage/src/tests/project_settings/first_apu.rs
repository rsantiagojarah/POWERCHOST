use powerchost_domain::{Client, ProjectLocation};

use super::{configure, currency, details, fixture};
use crate::Store;

#[test]
fn catalog_settings_are_saved_when_the_first_apu_registers_a_project() {
    let mut store = Store::open(":memory:").unwrap();
    let mut workspace = fixture::workspace();
    configure(&mut workspace);
    let client = workspace.catalogs.clients[0].clone();
    let location = workspace.catalogs.locations[0].clone();
    workspace.catalogs.clients.push(Client {
        id: "otro-cliente".into(),
        code: "0002".into(),
        name: "Otro cliente".into(),
    });
    workspace.catalogs.locations.push(ProjectLocation {
        id: "otro-distrito".into(),
        code: "040101".into(),
        district: "Arequipa".into(),
        province: "Arequipa".into(),
        department: "Arequipa".into(),
    });
    workspace.catalogs.currencies = vec![
        currency("USD", "$", "Dólares"),
        currency("EUR", "€", "Euros"),
        currency("PEN", "S/", "Soles"),
    ];
    let mut project = workspace.projects.pop().unwrap();
    project.folder_id = None;
    project.budgets[0].currency = "EUR".into();
    project.budgets[0].direct_administration = true;
    project.budgets[0].consecutive_items = true;
    let budget = &project.budgets[0];
    let mut analysis = budget.analyses[0].clone();
    analysis.components.clear();

    let original = store.load().unwrap();
    assert!(store
        .register_analysis(0, &project, &budget.id, &analysis)
        .unwrap_err()
        .contains("cliente"));
    assert_eq!(store.load().unwrap(), original);

    let saved = store
        .register_analysis_with_catalogs(
            0,
            &project,
            &budget.id,
            &analysis,
            Some(&workspace.catalogs),
        )
        .unwrap();
    assert_eq!(saved.revision, 1);
    assert_eq!(saved.data.projects[0].settings, Some(details()));
    assert_eq!(saved.data.catalogs.clients, [client]);
    assert_eq!(saved.data.catalogs.locations, [location]);
    assert_eq!(
        saved.data.catalogs.currencies,
        workspace.catalogs.currencies[..2]
    );
    assert!(!saved.data.catalogs.locations_seeded);
    let saved_budget = &saved.data.projects[0].budgets[0];
    assert!(saved_budget.direct_administration);
    assert!(saved_budget.consecutive_items);
    assert_eq!(saved_budget.analyses[0].code, Some(1));
    assert_eq!(store.load().unwrap(), saved);
    assert_eq!(
        store
            .register_analysis_with_catalogs(
                0,
                &project,
                &budget.id,
                &analysis,
                Some(&workspace.catalogs)
            )
            .unwrap(),
        saved
    );
}

#[test]
fn first_apu_validates_catalogs_and_keeps_previously_saved_entries() {
    let mut store = Store::open(":memory:").unwrap();
    let mut pending = fixture::workspace();
    configure(&mut pending);
    let project = pending.projects.pop().unwrap();
    let budget = &project.budgets[0];
    let analysis = &budget.analyses[0];

    let mut workspace = pending.clone();
    workspace.catalogs.clients[0].id = "saved-client".into();
    workspace.catalogs.locations[0].district = "Distrito guardado".into();
    let original = store.save(0, &workspace).unwrap();

    assert!(store
        .register_analysis_with_catalogs(1, &project, &budget.id, analysis, Some(&pending.catalogs))
        .unwrap_err()
        .contains("duplicado"));
    assert_eq!(store.load().unwrap(), original);

    pending.catalogs.clients[0].code = "0002".into();
    pending.catalogs.locations_seeded = false;
    let saved = store
        .register_analysis_with_catalogs(1, &project, &budget.id, analysis, Some(&pending.catalogs))
        .unwrap();
    assert_eq!(saved.revision, 2);
    assert_eq!(saved.data.projects[0].group_number, Some(1));
    assert_eq!(saved.data.projects[0].budgets[0].analyses[0].code, Some(1));
    assert_eq!(
        saved.data.catalogs.clients[0],
        original.data.catalogs.clients[0]
    );
    assert_eq!(saved.data.catalogs.clients[1], pending.catalogs.clients[0]);
    assert_eq!(
        saved.data.catalogs.locations,
        original.data.catalogs.locations
    );
    assert!(saved.data.catalogs.locations_seeded);
    assert_eq!(store.load().unwrap(), saved);
}
