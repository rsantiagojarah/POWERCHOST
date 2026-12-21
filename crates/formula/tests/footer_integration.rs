mod common;
use powerchost_domain::{
    apply_footer_scope, calculate_budget, resolved_footer, Budget, FooterBreakdown,
    FooterBreakdownKind, FooterBreakdownRow, FooterLineKind, FooterScope, Resource,
};
use powerchost_formula::{preview_formula, FormulaDefinition};
use rust_decimal::Decimal;

#[test]
fn contract_incidence_uses_direct_inputs_plus_overhead_and_profit_before_tax() {
    let (mut budget, resources) = common::budget();
    budget.analyses[0].components.truncate(1);
    budget.analyses[0].components[0].factor = "10000".into();
    budget.footer.profit_percent = "7".into();
    let def = FormulaDefinition {
        explicit_scope: true,
        sub_budget_ids: vec!["infraestructura".into()],
        overhead_profit_index: Some("39".into()),
        ..Default::default()
    };
    let result = preview_formula(&budget, &resources, &def).unwrap();
    assert_eq!(result.raw.len(), 2);
    assert_eq!(result.total_coefficient, "1.000");
    for (index, amount, factor) in [("47", "100000", "0.855"), ("39", "17000", "0.145")] {
        let term = result
            .monomials
            .iter()
            .find(|m| m.indices == [index])
            .unwrap();
        assert_eq!(term.amount, amount);
        assert_eq!(term.coefficient, factor);
    }
    budget.footer.tax_percent = "0".into();
    assert_eq!(result, preview_formula(&budget, &resources, &def).unwrap());
}

fn extra(budget: &Budget, resources: &[Resource], ids: &[&str]) -> String {
    let def = FormulaDefinition {
        sub_budget_ids: ids.iter().map(|s| s.to_string()).collect(),
        explicit_scope: !ids.is_empty(),
        overhead_profit_index: Some("34".into()),
        ..Default::default()
    };
    let result = preview_formula(budget, resources, &def).unwrap();
    assert_eq!(result.total_coefficient, "1.000");
    let total: Decimal = result
        .raw
        .iter()
        .map(|r| r.amount.parse::<Decimal>().unwrap())
        .sum();
    assert!(total > Decimal::ZERO);
    result
        .raw
        .into_iter()
        .find(|r| r.index == "34")
        .map(|r| r.amount)
        .unwrap_or("0".into())
}

#[test]
fn custom_and_ignored_lines_preserve_the_original_budget() {
    let (mut budget, resources) = common::budget();
    let first = ["infraestructura"];
    assert_eq!(extra(&budget, &resources, &first), "4.5");
    budget.footer = resolved_footer(&budget);
    budget.footer.lines[1].formula = "CD*20/100".into();
    assert_eq!(extra(&budget, &resources, &first), "7.5");
    let original = calculate_budget(&budget, &resources).unwrap().total;
    budget.footer.lines[1].ignore_in_polynomial = true;
    assert_eq!(extra(&budget, &resources, &first), "1.5");
    budget.footer.lines[1].ignore_in_polynomial = false;
    budget.footer.lines[2].ignore_in_polynomial = true;
    assert_eq!(extra(&budget, &resources, &first), "6");
    assert_eq!(
        calculate_budget(&budget, &resources).unwrap().total,
        original
    );
}

#[test]
fn shared_breakdown_counts_once_and_can_be_excluded() {
    let (mut budget, resources) = common::budget();
    budget.footer = resolved_footer(&budget);
    let gg = &mut budget.footer.lines[1];
    gg.kind = FooterLineKind::Breakdown;
    gg.formula.clear();
    gg.breakdown = Some(FooterBreakdown {
        rows: vec![FooterBreakdownRow {
            id: "r".into(),
            kind: FooterBreakdownKind::Resource,
            code: "a".into(),
            description: "Detalle".into(),
            unit: "glb".into(),
            people: String::new(),
            time: String::new(),
            participation: String::new(),
            quantity: "2".into(),
            price: "10".into(),
            resource_id: None,
            analysis_id: None,
        }],
    });
    let both = ["infraestructura", "acabados"];
    assert_eq!(extra(&budget, &resources, &both), "24.5");
    budget.footer.lines[1].ignore_in_polynomial = true;
    assert_eq!(extra(&budget, &resources, &both), "4.5");
    assert_eq!(
        calculate_budget(&budget, &resources).unwrap().overhead,
        "20.00"
    );
    budget.footer.lines[1].breakdown.as_mut().unwrap().rows[0]
        .quantity
        .clear();
    assert_eq!(extra(&budget, &resources, &both), "4.5");
    assert!(calculate_budget(&budget, &resources).is_err());
}

#[test]
fn per_sub_budget_design_and_ignores_apply_only_to_their_owner() {
    let (mut budget, resources) = common::budget();
    let ids = ["infraestructura".into(), "acabados".into()];
    apply_footer_scope(&mut budget.footer, FooterScope::PerSubBudget, &ids);
    budget.footer.sub_footers[0].lines[1].percent = "20".into();
    budget.footer.sub_footers[1].lines[2].ignore_in_polynomial = true;
    assert_eq!(extra(&budget, &resources, &["infraestructura"]), "7.5");
    assert_eq!(extra(&budget, &resources, &["acabados"]), "6");
    assert_eq!(
        extra(&budget, &resources, &["infraestructura", "acabados"]),
        "13.5"
    );
    budget.footer.sub_footers[1].lines[1].percent = "15".into();
    assert_eq!(
        extra(&budget, &resources, &["acabados", "infraestructura"]),
        "16.5"
    );
    assert_eq!(
        calculate_budget(&budget, &resources).unwrap().overhead,
        "9.00"
    );
}

#[test]
fn summary_only_excludes_charges_from_explicit_sub_budgets() {
    let (mut budget, resources) = common::budget();
    budget.footer.scope = FooterScope::SummaryOnly;
    assert_eq!(extra(&budget, &resources, &["infraestructura"]), "0");
    assert_eq!(
        extra(&budget, &resources, &["infraestructura", "acabados"]),
        "0"
    );
    assert_eq!(extra(&budget, &resources, &[]), "13.5");
    assert_eq!(
        calculate_budget(&budget, &resources).unwrap().total,
        "122.13"
    );
}

#[test]
fn switching_from_shared_uses_current_lines_and_summary_preserves_individual_designs() {
    let (mut budget, resources) = common::budget();
    let ids = ["infraestructura".to_owned(), "acabados".to_owned()];
    apply_footer_scope(&mut budget.footer, FooterScope::Shared, &ids);
    budget.footer.lines[1].percent = "20".into();
    apply_footer_scope(&mut budget.footer, FooterScope::PerSubBudget, &ids);
    assert_eq!(extra(&budget, &resources, &["infraestructura"]), "7.5");
    budget.footer.sub_footers[0].lines[1].percent = "25".into();
    apply_footer_scope(&mut budget.footer, FooterScope::SummaryOnly, &ids);
    apply_footer_scope(&mut budget.footer, FooterScope::PerSubBudget, &ids);
    assert_eq!(extra(&budget, &resources, &["infraestructura"]), "9");
}

#[test]
fn invalid_charges_do_not_silently_change_index_amounts() {
    let (mut budget, resources) = common::budget();
    let def = FormulaDefinition {
        overhead_profit_index: Some("34".into()),
        ..Default::default()
    };
    budget.footer = resolved_footer(&budget);
    let mut duplicate = budget.footer.lines[1].clone();
    duplicate.id = "otra".into();
    duplicate.variable = "gg".into();
    duplicate.formula = "999".into();
    budget.footer.lines.push(duplicate);
    assert!(preview_formula(&budget, &resources, &def).is_err());
    budget.footer.lines.pop();
    budget.footer.lines[1].formula.clear();
    assert!(preview_formula(&budget, &resources, &def).is_err());
}

#[test]
fn direct_administration_taxes_the_resource_price_only_once() {
    let (mut budget, resources) = common::budget();
    budget.direct_administration = true;
    budget.footer = resolved_footer(&budget);
    budget.footer.lines[2].ignore_in_polynomial = true;
    assert_eq!(extra(&budget, &resources, &["infraestructura"]), "3.54");
    let totals = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(totals.direct_cost, "106.20");
    assert_eq!(totals.tax, "0.00");
}
