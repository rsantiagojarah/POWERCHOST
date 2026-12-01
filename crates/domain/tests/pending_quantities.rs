mod common;

use powerchost_domain::{
    calculate_budget, preview_budget, preview_resource_usage, validate_workspace, BudgetIssueKind,
    BudgetStatus, Measurement, MeasurementKind, Project, Workspace,
};

#[test]
fn a_draft_item_with_no_metrado_is_provisional_and_distinct_from_zero() {
    let (mut budget, resources) = common::reference_budget();
    budget.sub_budgets[0].nodes[0].quantity.clear();
    budget.sub_budgets[0].nodes[1].quantity = "0".into();
    let mut workspace = Workspace {
        catalogs: Default::default(),
        folders: vec![],
        projects: vec![Project {
            id: "obra".into(),
            name: "Obra".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            group_number: None,
            budgets: vec![budget.clone()],
            settings: None,
        }],
        resources: resources.clone(),
    };
    validate_workspace(&workspace).unwrap();

    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.totals.nodes[0].quantity, "");
    assert_eq!(preview.totals.nodes[0].unit_price, "10.05");
    assert_eq!(preview.totals.nodes[0].partial, "0.00");
    assert_eq!(preview.totals.nodes[1].quantity, "0");
    assert_eq!(preview.totals.direct_cost, "0.00");
    assert_eq!(preview.issues.len(), 1);
    assert_eq!(preview.issues[0].kind, BudgetIssueKind::Quantity);
    assert_eq!(preview.issues[0].node_id.as_deref(), Some("puente"));
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("completa el metrado directo"));
    workspace.projects[0].budgets[0].status = BudgetStatus::Closed;
    assert!(validate_workspace(&workspace).is_err());

    budget.sub_budgets[0].nodes[0].quantity = "0".into();
    let resolved = preview_budget(&budget, &resources).unwrap();
    assert!(resolved.issues.is_empty());
    assert_eq!(
        resolved.totals,
        calculate_budget(&budget, &resources).unwrap()
    );
}

#[test]
fn detailed_measurements_can_supply_a_pending_direct_quantity() {
    let (mut budget, resources) = common::reference_budget();
    let node = &mut budget.sub_budgets[0].nodes[0];
    node.quantity.clear();
    node.measurements.push(Measurement {
        id: "detalle".into(),
        name: "Tramo".into(),
        kind: MeasurementKind::Normal,
        count: "2".into(),
        length: "3".into(),
        width: None,
        height: None,
        weight_per_meter: None,
    });
    let preview = preview_budget(&budget, &resources).unwrap();
    assert!(preview.issues.is_empty());
    assert_eq!(preview.totals.nodes[0].quantity, "6");
    assert_eq!(preview.totals.nodes[0].partial, "60.30");
    assert_eq!(
        preview.totals,
        calculate_budget(&budget, &resources).unwrap()
    );
}

#[test]
fn resource_usage_marks_quantities_pending_unless_the_apu_coefficient_is_zero() {
    let (mut budget, resources) = common::reference_budget();
    budget.sub_budgets[0].nodes[0].quantity.clear();
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    let equipment = |id: &str| usage.iter().find(|row| row.resource_id == id).unwrap();
    assert_eq!(equipment("compactador").quantity, None);
    assert_eq!(equipment("compactador").partial, None);
    assert_eq!(equipment("herramientas").quantity.as_deref(), Some("0"));
    assert_eq!(equipment("herramientas").partial, None);

    budget.analyses[0].components[4].factor = "0".into();
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    let equipment = usage
        .iter()
        .find(|row| row.resource_id == "compactador")
        .unwrap();
    assert_eq!(equipment.quantity.as_deref(), Some("0"));
    assert_eq!(equipment.partial.as_deref(), Some("0.00"));
}
