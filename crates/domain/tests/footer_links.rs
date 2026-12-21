mod common;

use powerchost_domain::{
    calculate_budget, preview_budget, resolved_footer, Budget, FooterBreakdown,
    FooterBreakdownKind, FooterBreakdownRow, FooterLineKind,
};

fn link(budget: &mut Budget, kind: FooterBreakdownKind, id: &str) {
    budget.footer = resolved_footer(budget);
    let line = &mut budget.footer.lines[1];
    line.kind = FooterLineKind::Breakdown;
    line.breakdown = Some(FooterBreakdown {
        rows: vec![FooterBreakdownRow {
            id: "detalle".into(),
            kind,
            code: "A".into(),
            description: "Referencia".into(),
            unit: "und".into(),
            people: "".into(),
            time: "".into(),
            participation: "".into(),
            quantity: "2".into(),
            price: "999".into(),
            resource_id: (kind == FooterBreakdownKind::Resource).then(|| id.to_owned()),
            analysis_id: (kind == FooterBreakdownKind::Analysis).then(|| id.to_owned()),
        }],
    });
}

#[test]
fn linked_input_uses_the_current_budget_price_and_never_the_old_copy() {
    let (mut budget, resources) = common::reference_budget();
    link(&mut budget, FooterBreakdownKind::Resource, "capataz");
    let calc = |b: &Budget| calculate_budget(b, &resources).unwrap().overhead;
    assert_eq!(calc(&budget), "63.70");
    budget.prices[0].amount = "15".into();
    assert_eq!(calc(&budget), "30.00");
    budget.direct_administration = true;
    assert_eq!(calc(&budget), "35.40");
}

#[test]
fn linked_analysis_uses_its_current_unit_price() {
    let (mut budget, resources) = common::reference_budget();
    link(&mut budget, FooterBreakdownKind::Analysis, "43548");
    for price in ["10", "50"] {
        budget.prices[1].amount = price.into();
        let totals = calculate_budget(&budget, &resources).unwrap();
        let unit = totals.analyses[0]
            .unit_price
            .parse::<rust_decimal::Decimal>()
            .unwrap();
        assert!(unit > rust_decimal::Decimal::ZERO);
        assert_eq!(totals.overhead, format!("{:.2}", unit + unit));
    }
}

#[test]
fn unresolved_links_stay_pending_and_block_final_amounts() {
    let (mut budget, resources) = common::reference_budget();
    for kind in [FooterBreakdownKind::Resource, FooterBreakdownKind::Analysis] {
        link(&mut budget, kind, "ausente");
        let preview = preview_budget(&budget, &resources).unwrap();
        assert!(preview.totals.footer_lines[1].pending);
        assert!(!preview.totals.footer_lines[2].pending);
        for line in &preview.totals.footer_lines[3..] {
            assert!(line.pending, "Falta propagar el pendiente a {}", line.id);
        }
        assert!(calculate_budget(&budget, &resources).is_err());
    }
}
