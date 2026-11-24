mod common;

use powerchost_domain::{calculate_budget, Measurement, MeasurementKind};

#[test]
fn a_shared_analysis_preserves_separate_quantities_and_title_totals() {
    let (budget, resources) = common::reference_budget();
    let result = calculate_budget(&budget, &resources).unwrap();

    assert_eq!(result.analyses[0].unit_price, "10.05");
    assert_eq!(result.analyses[0].components[0].unit_price, "7.33");
    assert_eq!(result.analyses[0].components[0].partial, "0.22");
    assert_eq!(result.analyses[0].components[2].partial, "2.90");
    assert_eq!(result.nodes[0].quantity, "241.96");
    assert_eq!(result.nodes[0].partial, "2431.70");
    assert_eq!(result.nodes[1].quantity, "211.55");
    assert_eq!(result.nodes[1].partial, "2126.08");
    assert_eq!(result.nodes[2].partial, "4557.78");
    assert_eq!(result.nodes[3].partial, "2431.70");
    assert_eq!(result.direct_cost, "4557.78");
}

#[test]
fn footer_rounds_each_concept_before_it_contributes_to_next_concept() {
    let (budget, resources) = common::reference_budget();
    let result = calculate_budget(&budget, &resources).unwrap();

    assert_eq!(result.overhead, "455.78");
    assert_eq!(result.profit, "319.04");
    assert_eq!(result.subtotal, "5332.60");
    assert_eq!(result.tax, "959.87");
    assert_eq!(result.total, "6292.47");
}

#[test]
fn measurement_details_replace_direct_quantity_in_each_mode() {
    let (mut budget, resources) = common::reference_budget();
    let nodes = &mut budget.sub_budgets[0].nodes;
    nodes[0].measurements.push(Measurement {
        id: "normal".into(),
        name: "Paño".into(),
        kind: MeasurementKind::Normal,
        count: "2".into(),
        length: "3".into(),
        width: Some("4".into()),
        height: Some("0.5".into()),
        weight_per_meter: None,
    });
    nodes[1].measurements.push(Measurement {
        id: "acero".into(),
        name: "Barras".into(),
        kind: MeasurementKind::Steel,
        count: "5".into(),
        length: "4".into(),
        width: None,
        height: None,
        weight_per_meter: Some("0.5".into()),
    });
    let result = calculate_budget(&budget, &resources).unwrap();

    assert_eq!(result.nodes[0].quantity, "12");
    assert_eq!(result.nodes[0].partial, "120.60");
    assert_eq!(result.nodes[1].quantity, "10");
    assert_eq!(result.nodes[1].partial, "100.50");
}

#[test]
fn crew_cost_uses_the_unrounded_effort_at_a_half_cent() {
    let (mut budget, resources) = common::reference_budget();
    budget.workday_hours = "1".into();
    budget.analyses[0].productivity = "14".into();
    budget.analyses[0].components = vec![budget.analyses[0].components[2].clone()];
    budget.prices[1].amount = "0.07".into();

    let result = calculate_budget(&budget, &resources).unwrap();

    assert_eq!(result.analyses[0].components[0].partial, "0.01");
}
