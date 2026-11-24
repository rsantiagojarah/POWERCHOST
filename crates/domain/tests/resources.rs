mod common;

use powerchost_domain::{calculate_budget, consolidate_resources};
use rust_decimal::Decimal;

#[test]
fn contributions_include_every_usage_in_order_without_rounding_again() {
    let (budget, resources) = common::reference_budget();
    let totals = calculate_budget(&budget, &resources).unwrap();
    let contributions = consolidate_resources(&budget, &totals).unwrap();

    let ids: Vec<_> = contributions
        .iter()
        .map(|item| item.resource_id.as_str())
        .collect();
    assert_eq!(
        ids,
        ["herramientas", "capataz", "operario", "peon", "compactador"]
    );
    assert_eq!(contributions[0].quantity, Decimal::ZERO);
    assert_eq!(contributions[0].amount.to_string(), "99.7722");
    assert_eq!(contributions[1].quantity.to_string(), "4.5351");
    assert_eq!(contributions[1].amount.to_string(), "145.1232");
    let amount: Decimal = contributions.iter().map(|item| item.amount).sum();
    assert_eq!(amount.to_string(), "4557.7755");
}

#[test]
fn incomplete_calculation_does_not_silently_drop_a_resource() {
    let (budget, resources) = common::reference_budget();
    let mut totals = calculate_budget(&budget, &resources).unwrap();
    totals.analyses[0].components.pop();

    let error = consolidate_resources(&budget, &totals).unwrap_err();
    assert!(error.contains("cálculo de los aportes está incompleto"));
}
