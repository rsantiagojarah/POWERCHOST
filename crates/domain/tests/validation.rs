mod common;

use powerchost_domain::{
    calculate_budget, preview_analysis, preview_budget, validate_workspace, Budget, BudgetStatus,
    Folder, Project, Resource, Workspace,
};

#[test]
fn rejects_cycles_in_folder_and_item_hierarchies() {
    let mut workspace = Workspace::default();
    workspace.folders.push(Folder {
        id: "folder".into(),
        name: "Carpeta".into(),
        parent_id: Some("folder".into()),
    });
    assert!(validate_workspace(&workspace)
        .unwrap_err()
        .contains("ciclo"));

    let (mut budget, resources) = common::reference_budget();
    budget.sub_budgets[0].nodes[2].parent_id = Some("titulo-hijo".into());
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("ciclo"));
}

#[test]
fn rejects_references_and_unallowed_precision() {
    let (mut budget, resources) = common::reference_budget();
    budget.sub_budgets[0].nodes[0].analysis_id = Some("inexistente".into());
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("no existe el análisis"));

    budget.sub_budgets[0].nodes[0].analysis_id = Some("43548".into());
    budget.prices[0].amount = "31.851".into();
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("2 decimales"));

    budget.prices[0].amount = "31.85".into();
    budget.sub_budgets[0].nodes[0].quantity = "1.0000001".into();
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("6 decimales"));
}

#[test]
fn permits_incomplete_draft_but_reports_missing_prices_during_calculation() {
    let (mut budget, resources) = common::reference_budget();
    budget.prices.remove(1);
    let workspace = Workspace {
        catalogs: Default::default(),
        folders: vec![],
        projects: vec![Project {
            id: "project".into(),
            group_number: None,
            name: "Obra".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            budgets: vec![budget.clone()],
            settings: None,
        }],
        resources,
    };
    validate_workspace(&workspace).unwrap();

    let error = calculate_budget(&budget, &workspace.resources).unwrap_err();
    assert!(error.contains("falta el precio del insumo «Operario»"));
}

#[test]
fn reports_decimal_overflow_without_panicking() {
    let (mut budget, resources) = common::reference_budget();
    budget.sub_budgets[0].nodes[0].quantity = rust_decimal::Decimal::MAX.to_string();
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("fuera de rango"));
}

#[test]
fn previews_skip_only_unused_analyses_with_missing_prices() {
    let (mut budget, mut resources) = common::reference_budget();
    let mut resource = resources[0].clone();
    resource.id = "sin-precio".into();
    resources.push(resource);

    let mut complete = budget.analyses[0].clone();
    complete.id = "completo".into();
    let mut incomplete = complete.clone();
    incomplete.id = "incompleto".into();
    incomplete.components[1].resource_id = "sin-precio".into();
    budget.analyses.extend([complete, incomplete]);

    let result = calculate_budget(&budget, &resources).unwrap();
    let previews: Vec<_> = result
        .analyses
        .iter()
        .map(|item| item.id.as_str())
        .collect();
    assert_eq!(previews, ["43548", "completo"]);
    assert_eq!(result.direct_cost, "4557.78");

    budget.sub_budgets[0].nodes[0].analysis_id = Some("incompleto".into());
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("falta el precio"));
}

#[test]
fn keeps_pending_unit_edits_in_the_draft_and_previews_the_same_amounts() {
    let (mut budget, resources) = common::reference_budget();
    let original = calculate_budget(&budget, &resources).unwrap();
    budget.analyses[0].unit = "M3".into();

    let workspace = workspace_with_budget(budget.clone(), resources.clone());
    validate_workspace(&workspace).unwrap();
    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.totals, original);
    assert!(preview.issues.is_empty());
    let analysis = preview_analysis(&budget, &resources, "43548").unwrap();
    assert_eq!(analysis.totals, original.analyses[0]);
    assert!(analysis.issues.is_empty());
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("Recalcular todo"));

    for node in &mut budget.sub_budgets[0].nodes[..2] {
        assert_eq!(node.unit, "M2");
        node.unit = "M3".into();
    }
    assert_eq!(calculate_budget(&budget, &resources).unwrap(), original);
}

#[test]
fn rejects_mismatched_units_in_closed_or_malformed_budgets() {
    let (mut budget, resources) = common::reference_budget();
    budget.analyses[0].unit = "M3".into();
    budget.status = BudgetStatus::Closed;
    let workspace = workspace_with_budget(budget.clone(), resources.clone());
    assert!(validate_workspace(&workspace).is_err());
    assert!(preview_budget(&budget, &resources).is_err());
    assert!(preview_analysis(&budget, &resources, "43548").is_err());

    budget.status = BudgetStatus::Draft;
    budget.analyses[0].unit = "  ".into();
    let workspace = workspace_with_budget(budget.clone(), resources.clone());
    assert!(validate_workspace(&workspace).is_err());
    assert!(preview_budget(&budget, &resources).is_err());
}

fn workspace_with_budget(budget: Budget, resources: Vec<Resource>) -> Workspace {
    Workspace {
        catalogs: Default::default(),
        folders: vec![],
        projects: vec![Project {
            id: "project".into(),
            group_number: None,
            name: "Obra".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            budgets: vec![budget],
            settings: None,
        }],
        resources,
    }
}
