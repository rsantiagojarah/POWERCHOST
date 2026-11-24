mod common;

use powerchost_formula::{calculate_formula, FormulaDefinition, IndexGroup, Monomial};

#[test]
fn only_positive_contributions_require_index_codes() {
    let (mut budget, mut resources) = common::budget();
    let definition = FormulaDefinition::default();
    resources[0].unified_index = Some("   ".into());
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("Insumo 47» requiere"));

    budget.analyses[0].components[0].factor = "0".into();
    let result = calculate_formula(&budget, &resources, &definition).unwrap();
    assert_eq!(result.raw.len(), 2);
}

#[test]
fn verifies_the_requested_scope() {
    let (budget, resources) = common::budget();
    let mut definition = FormulaDefinition {
        sub_budget_ids: vec!["inexistente".into()],
        ..Default::default()
    };
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("no pertenece"));
    definition.sub_budget_ids = vec!["acabados".into(), "acabados".into()];
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("está repetido"));
}

#[test]
fn checks_index_memberships_and_coverage() {
    let (budget, resources) = common::budget();
    let mut definition = FormulaDefinition {
        groups: vec![IndexGroup {
            representative: "47".into(),
            members: vec!["47".into()],
        }],
        ..Default::default()
    };
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("repetido en los agrupamientos"));

    definition.groups[0].members = vec!["inexistente".into()];
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("no tiene incidencia"));

    definition.groups[0].members = vec!["21".into()];
    definition.monomials = vec![Monomial {
        symbol: "MO".into(),
        indices: vec!["47".into()],
    }];
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("Faltan índices"));

    definition.monomials[0].indices.push("47".into());
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("repetido en los monomios"));

    definition.monomials[0].indices = vec!["21".into(), "39".into()];
    assert!(calculate_formula(&budget, &resources, &definition)
        .unwrap_err()
        .contains("no tiene incidencia agrupada"));
}
