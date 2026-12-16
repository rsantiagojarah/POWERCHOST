mod common;

use powerchost_formula::{calculate_formula, FormulaDefinition, IndexGroup, Monomial};
use rust_decimal::Decimal;

#[test]
fn nested_subanalysis_is_expanded_to_real_indices() {
    let (mut budget, resources) = common::budget();
    budget.prices[0].amount = "10".into();
    budget.prices[1].amount = "20".into();
    budget.prices[2].amount = "30".into();
    let mut child = budget.analyses[0].clone();
    child.id = "sub-apu".into();
    budget.analyses[0].components = vec![powerchost_domain::Component {
        id: "sp".into(),
        resource_id: String::new(),
        sub_analysis_id: Some(child.id.clone()),
        mode: powerchost_domain::ComponentMode::Quantity,
        factor: "0.5".into(),
    }];
    budget.analyses.push(child);
    let result = calculate_formula(
        &budget,
        &resources,
        &FormulaDefinition {
            sub_budget_ids: vec!["infraestructura".into()],
            ..Default::default()
        },
    )
    .unwrap();
    let actual: Vec<_> = result
        .raw
        .iter()
        .map(|entry| (entry.index.as_str(), entry.amount.as_str()))
        .collect();
    assert_eq!(actual, [("21", "10"), ("39", "15"), ("47", "5")]);
}

#[test]
fn drafts_allow_grouping_without_final_monomials() {
    let (budget, resources) = common::budget();
    let definition = FormulaDefinition {
        sub_budget_ids: vec!["infraestructura".into()],
        groups: vec![IndexGroup {
            representative: "47".into(),
            members: vec!["21".into()],
        }],
        ..Default::default()
    };
    let result = calculate_formula(&budget, &resources, &definition).unwrap();

    assert_eq!(result.raw[0].index, "21");
    assert_eq!(result.raw[0].amount, "10");
    assert_eq!(result.raw[0].percent, "33.3333");
    assert_eq!(result.grouped[1].index, "47");
    assert_eq!(result.grouped[1].amount, "20");
    assert_eq!(result.grouped[1].percent, "66.6667");
    assert!(result.monomials.is_empty());
    assert_eq!(result.total_coefficient, "0.000");
}

#[test]
fn includes_overhead_and_profit_for_the_scope_without_tax() {
    let (budget, resources) = common::budget();
    let definition = FormulaDefinition {
        sub_budget_ids: vec!["infraestructura".into()],
        overhead_profit_index: Some("99".into()),
        ..Default::default()
    };
    let result = calculate_formula(&budget, &resources, &definition).unwrap();
    assert_eq!(result.raw[3].index, "99");
    assert_eq!(result.raw[3].amount, "4.5");
    assert_eq!(result.raw[3].percent, "13.0435");

    let all = FormulaDefinition {
        sub_budget_ids: vec![],
        ..definition
    };
    let result = calculate_formula(&budget, &resources, &all).unwrap();
    assert_eq!(result.raw[0].amount, "30");
    assert_eq!(result.raw[3].amount, "13.5");
}

#[test]
fn direct_administration_uses_input_prices_with_tax_in_the_selected_scope() {
    let (mut budget, resources) = common::budget();
    budget.direct_administration = true;
    let definition = FormulaDefinition {
        sub_budget_ids: vec!["infraestructura".into()],
        overhead_profit_index: Some("99".into()),
        ..Default::default()
    };
    let result = calculate_formula(&budget, &resources, &definition).unwrap();

    assert_eq!(result.raw[0].index, "21");
    assert_eq!(result.raw[0].amount, "11.8");
    assert_eq!(result.raw[3].index, "99");
    assert_eq!(result.raw[3].amount, "5.31");
}

#[test]
fn apportions_equal_remainders_by_definition_order() {
    let (budget, resources) = common::budget();
    let definition = FormulaDefinition {
        monomials: [("M", "47"), ("A", "21"), ("E", "39")]
            .into_iter()
            .map(|(symbol, index)| Monomial {
                symbol: symbol.into(),
                indices: vec![index.into()],
            })
            .collect(),
        ..Default::default()
    };
    let result = calculate_formula(&budget, &resources, &definition).unwrap();
    let coefficients: Vec<_> = result
        .monomials
        .iter()
        .map(|item| item.coefficient.as_str())
        .collect();

    assert_eq!(coefficients, ["0.334", "0.333", "0.333"]);
    let sum: Decimal = coefficients
        .into_iter()
        .map(|value| Decimal::from_str_exact(value).unwrap())
        .sum();
    assert_eq!(sum.to_string(), result.total_coefficient);
}

#[test]
fn assigns_the_remainder_to_the_highest_fraction() {
    let (budget, resources) = common::budget();
    let definition = FormulaDefinition {
        monomials: vec![
            Monomial {
                symbol: "E".into(),
                indices: vec!["39".into()],
            },
            Monomial {
                symbol: "MO".into(),
                indices: vec!["47".into(), "21".into()],
            },
        ],
        ..Default::default()
    };
    let result = calculate_formula(&budget, &resources, &definition).unwrap();
    assert_eq!(result.monomials[0].coefficient, "0.333");
    assert_eq!(result.monomials[1].coefficient, "0.667");
    assert_eq!(result.total_coefficient, "1.000");
}
