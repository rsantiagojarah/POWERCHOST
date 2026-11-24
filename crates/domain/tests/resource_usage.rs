mod common;

use powerchost_domain::{preview_resource_usage, Budget, Resource, ResourceUsage, SubBudget};

#[test]
fn combines_shared_and_duplicated_analyses_in_the_selected_sub_budget() {
    let (budget, resources) = reference_usage();

    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity.as_deref(), Some("16"));
    assert_eq!(equipment.partial.as_deref(), Some("400.00"));

    let exterior = preview_resource_usage(&budget, &resources, "exterior").unwrap();
    let equipment = exterior
        .iter()
        .find(|row| row.resource_id == "compactador")
        .unwrap();
    assert_eq!(equipment.quantity.as_deref(), Some("100"));
    assert_eq!(equipment.partial.as_deref(), Some("2500.00"));
}

#[test]
fn keeps_the_quantity_when_only_price_is_pending() {
    let (mut budget, resources) = reference_usage();
    budget
        .prices
        .retain(|price| price.resource_id != "compactador");

    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity.as_deref(), Some("16"));
    assert_eq!(equipment.partial, None);
}

#[test]
fn known_zero_applied_to_nonzero_metrados_has_zero_cost_without_a_price() {
    let (mut budget, resources) = reference_usage();
    for analysis in &mut budget.analyses {
        analysis.components[4].factor = "0.000".into();
    }
    budget
        .prices
        .retain(|price| price.resource_id != "compactador");

    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity.as_deref(), Some("0"));
    assert_eq!(equipment.partial.as_deref(), Some("0.00"));

    budget.analyses[1].components[4].factor.clear();
    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity, None);
    assert_eq!(equipment.partial, None);
}

#[test]
fn reports_the_sum_as_pending_when_one_of_its_factors_is_unknown() {
    let (mut budget, resources) = reference_usage();
    budget.analyses[1].components[4].factor.clear();

    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity, None);
    assert_eq!(equipment.partial, None);
}

#[test]
fn a_zero_measured_item_contributes_zeros_even_with_pending_inputs() {
    let (mut budget, resources) = reference_usage();
    let nodes = &mut budget.sub_budgets[0].nodes;
    nodes[0].quantity = "0".into();
    nodes[1].quantity = "0".into();
    nodes[4].quantity = "0".into();
    budget.analyses[1].components[4].factor.clear();
    budget
        .prices
        .retain(|price| price.resource_id != "compactador");

    let equipment = equipment_usage(&budget, &resources);
    assert_eq!(equipment.quantity.as_deref(), Some("0"));
    assert_eq!(equipment.partial.as_deref(), Some("0.00"));
}

#[test]
fn labor_percentage_has_no_physical_quantity_and_needs_its_labor_cost() {
    let (mut budget, resources) = reference_usage();
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    let tools = usage
        .iter()
        .find(|row| row.resource_id == "herramientas")
        .unwrap();
    assert_eq!(tools.quantity.as_deref(), Some("0"));
    assert!(tools.partial.is_some());

    budget
        .prices
        .retain(|price| price.resource_id != "operario");
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    let tools = usage
        .iter()
        .find(|row| row.resource_id == "herramientas")
        .unwrap();
    assert_eq!(tools.quantity.as_deref(), Some("0"));
    assert_eq!(tools.partial, None);
}

#[test]
fn unrelated_sub_budget_does_not_affect_the_result_and_unknown_scope_fails() {
    let (mut budget, resources) = reference_usage();
    budget.sub_budgets[1].nodes[0].quantity = "inválido".into();

    assert_eq!(
        equipment_usage(&budget, &resources).partial.as_deref(),
        Some("400.00")
    );
    let error = preview_resource_usage(&budget, &resources, "desconocido").unwrap_err();
    assert!(error.contains("desconocido"));
}

fn equipment_usage(budget: &Budget, resources: &[Resource]) -> ResourceUsage {
    preview_resource_usage(budget, resources, "infraestructura")
        .unwrap()
        .into_iter()
        .find(|row| row.resource_id == "compactador")
        .unwrap()
}

fn reference_usage() -> (Budget, Vec<Resource>) {
    let (mut budget, resources) = common::reference_budget();
    let analysis = &mut budget.analyses[0];
    analysis.productivity = "4".into();
    let mut duplicate = analysis.clone();
    duplicate.id = "duplicado".into();
    budget.analyses.push(duplicate);

    let nodes = &mut budget.sub_budgets[0].nodes;
    nodes[0].quantity = "6".into();
    nodes[1].quantity = "1".into();
    let mut third = nodes[1].clone();
    third.id = "tercera".into();
    third.code = "03.02".into();
    third.analysis_id = Some("duplicado".into());
    nodes.push(third);

    let mut exterior = nodes[0].clone();
    exterior.id = "externa".into();
    exterior.parent_id = None;
    exterior.quantity = "50".into();
    budget.sub_budgets.push(SubBudget {
        id: "exterior".into(),
        name: "Exterior".into(),
        nodes: vec![exterior],
    });
    (budget, resources)
}
