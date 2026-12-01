mod common;

use powerchost_domain::{
    calculate_budget, preview_analysis, preview_resource_usage, Budget, ComponentMode, Resource,
};

#[test]
fn direct_administration_includes_tax_in_inputs_and_omits_it_from_the_footer() {
    let (mut budget, resources) = budget_with_one_input("100", "1");
    budget.footer.overhead_percent = "10".into();

    budget.direct_administration = false;
    let standard = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(standard.direct_cost, "100.00");
    assert_eq!(standard.tax, "19.80");
    assert_eq!(standard.total, "129.80");

    budget.direct_administration = true;
    let direct = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(direct.analyses[0].components[0].unit_price, "118.00");
    assert_eq!(direct.direct_cost, "118.00");
    assert_eq!(direct.overhead, "11.80");
    assert_eq!(direct.tax, "0.00");
    assert_eq!(direct.total, "129.80");

    let analysis = preview_analysis(&budget, &resources, &budget.analyses[0].id).unwrap();
    assert_eq!(analysis.totals, direct.analyses[0]);
    let usage = preview_resource_usage(&budget, &resources, &budget.sub_budgets[0].id).unwrap();
    assert_eq!(usage[0].resource_id, "compactador");
    assert_eq!(usage[0].unit_price.as_deref(), Some("118.00"));
    assert_eq!(usage[0].partial.as_deref(), Some("118.00"));
    assert_eq!(budget.prices[0].amount, "100");
}

#[test]
fn direct_administration_rounds_the_unit_price_before_multiplying() {
    let (budget, resources) = budget_with_one_input("0.03", "3");
    let direct = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(direct.analyses[0].components[0].unit_price, "0.04");
    assert_eq!(direct.direct_cost, "0.12");
    assert_eq!(direct.tax, "0.00");
    assert_eq!(direct.total, "0.12");
}

fn budget_with_one_input(price: &str, factor: &str) -> (Budget, Vec<Resource>) {
    let (mut budget, resources) = common::reference_budget();
    budget.direct_administration = true;
    budget.footer.overhead_percent = "0".into();
    budget.footer.profit_percent = "0".into();
    budget
        .prices
        .retain(|price| price.resource_id == "compactador");
    budget.prices[0].amount = price.into();
    budget.analyses[0]
        .components
        .retain(|component| component.resource_id == "compactador");
    let component = &mut budget.analyses[0].components[0];
    component.mode = ComponentMode::Quantity;
    component.factor = factor.into();
    budget.sub_budgets[0].nodes.truncate(1);
    let node = &mut budget.sub_budgets[0].nodes[0];
    node.parent_id = None;
    node.quantity = "1".into();
    (budget, resources)
}
