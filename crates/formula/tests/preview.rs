mod common;

use powerchost_formula::{preview_formula, FormulaDefinition, IndexGroup, Monomial};

// Cantidades sintéticas sobre 100 000 para reproducir porcentajes observados.
fn sample(
    rows: &[(&str, u32)],
    definition: &FormulaDefinition,
) -> Result<powerchost_formula::FormulaResult, String> {
    let (mut budget, mut resources) = common::budget();
    budget.sub_budgets.truncate(1);
    let mut price = budget.prices[0].clone();
    let mut component = budget.analyses[0].components[0].clone();
    let mut resource = resources[0].clone();
    resources.clear();
    budget.prices.clear();
    budget.analyses[0].components.clear();
    for &(code, amount) in rows {
        resource.id = code.into();
        resource.code = code.into();
        resource.unified_index = Some(code.into());
        resources.push(resource.clone());
        price.resource_id = code.into();
        price.amount = amount.to_string();
        budget.prices.push(price.clone());
        component.id = code.into();
        component.resource_id = code.into();
        budget.analyses[0].components.push(component.clone());
    }
    preview_formula(&budget, &resources, definition)
}

#[test]
fn representative_includes_own_incidence_and_only_its_children() {
    let groups = [
        ("30", ["01", "02", "03", "04"]),
        ("21", ["05", "06", "07", "08"]),
    ]
    .into_iter()
    .map(|(rep, members)| IndexGroup {
        representative: rep.into(),
        members: members.map(String::from).to_vec(),
    })
    .collect();
    let result = sample(
        &[
            ("30", 16393),
            ("01", 369),
            ("02", 89),
            ("03", 8),
            ("04", 32),
            ("21", 4539),
            ("05", 160),
            ("06", 1331),
            ("07", 1004),
            ("08", 325),
            ("47", 75750),
        ],
        &FormulaDefinition {
            groups,
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(result.grouped.len(), 3);
    assert_eq!(result.grouped[0].percent, "7.359");
    assert_eq!(result.grouped[1].percent, "16.891");
    assert_eq!(result.raw[9].percent, "16.393");
}

#[test]
fn preview_has_factors_before_symbol_assignment() {
    let one = sample(&[("39", 100)], &Default::default()).unwrap();
    assert_eq!(one.monomials[0].coefficient, "1.000");
    assert_eq!(one.monomials[0].symbol, "");
    assert_eq!(one.expression, "K =");
    let result = sample(
        &[("47", 20799), ("05", 9653), ("43", 4404), ("30", 65144)],
        &Default::default(),
    )
    .unwrap();
    for (code, expected) in [("47", "0.208"), ("05", "0.097"), ("43", "0.044")] {
        let m = result
            .monomials
            .iter()
            .find(|m| m.indices[0] == code)
            .unwrap();
        assert_eq!(m.coefficient, expected);
        assert_eq!(m.shares, ["100.00"]);
    }
}

#[test]
fn composition_is_relative_to_monomial_not_whole_budget() {
    let mut definition = FormulaDefinition {
        monomials: vec![
            Monomial {
                symbol: "A".into(),
                indices: vec!["21".into(), "47".into()],
            },
            Monomial {
                symbol: "B".into(),
                indices: vec!["39".into()],
            },
        ],
        ..Default::default()
    };
    let rows = [("21", 10), ("47", 30), ("39", 60)];
    let result = sample(&rows, &definition).unwrap();
    assert_eq!(result.monomials[0].percent, "40.000");
    assert_eq!(result.monomials[0].shares, ["25.00", "75.00"]);
    assert!(result.expression.contains("0.400"));
    assert!(result.expression.contains("0.600"));
    definition.monomials[1].symbol = "a".into();
    assert!(sample(&rows, &definition).unwrap_err().contains("repetido"));
}

#[test]
fn explicit_empty_selection_and_zero_cost_never_produce_a_formula() {
    let def = FormulaDefinition {
        explicit_scope: true,
        ..Default::default()
    };
    assert!(sample(&[("39", 10)], &def)
        .unwrap_err()
        .contains("subpresupuesto"));
    assert!(sample(&[("39", 0)], &Default::default()).is_err());
}

#[test]
fn grouping_in_both_directions_and_composing_factors_like_0522() {
    let rows = [("29", 710), ("34", 274), ("39", 17000), ("47", 82016)];
    let mut def = FormulaDefinition::default();
    for (parent, child, own) in [("29", "34", "0.710"), ("34", "29", "0.274")] {
        def.groups = vec![IndexGroup {
            representative: parent.into(),
            members: vec![child.into()],
        }];
        let result = sample(&rows, &def).unwrap();
        assert_eq!(
            result
                .raw
                .iter()
                .find(|r| r.index == parent)
                .unwrap()
                .percent,
            own
        );
        assert_eq!(result.grouped[0].percent, "0.984");
        assert_eq!(result.monomials[0].coefficient, "0.010");
        assert_eq!(result.monomials[0].indices, [parent]);
        assert_eq!(result.monomials.len(), 3);
        assert_eq!(
            sample(&rows, &Default::default()).unwrap().monomials.len(),
            4
        );
    }
    def.monomials = vec![
        Monomial {
            symbol: "J".into(),
            indices: vec!["47".into()],
        },
        Monomial {
            symbol: "G".into(),
            indices: vec!["34".into(), "39".into()],
        },
    ];
    let result = sample(&rows, &def).unwrap();
    assert_eq!(
        result
            .grouped
            .iter()
            .map(|r| r.index.as_str())
            .collect::<Vec<_>>(),
        ["47", "34", "39"]
    );
    assert_eq!(result.monomials[1].shares, ["5.56", "94.44"]);
    assert_eq!(result.monomials[1].coefficient, "0.180");
    assert!(result.expression.contains("0.180*(Gr/G0)"));
    def.monomials[0].symbol.clear();
    let partial = sample(&rows, &def).unwrap();
    assert_eq!(partial.expression, "K = 0.180*(Gr/G0)");
    assert_eq!(partial.monomials.len(), 2);
}

#[test]
fn reordering_does_not_reassign_thousandths_between_tied_indices() {
    let rows = [("21", 1), ("29", 1), ("34", 1)];
    let first = sample(&rows, &Default::default()).unwrap();
    assert_eq!(first.monomials[0].coefficient, "0.334");
    let def = FormulaDefinition {
        monomials: vec![
            Monomial {
                symbol: "".into(),
                indices: vec!["29".into()],
            },
            Monomial {
                symbol: "G".into(),
                indices: vec!["34".into(), "21".into()],
            },
        ],
        ..Default::default()
    };
    let result = sample(&rows, &def).unwrap();
    assert_eq!(result.monomials[1].coefficient, "0.667");
    assert_eq!(result.monomials[1].shares, ["49.93", "50.07"]);
}
