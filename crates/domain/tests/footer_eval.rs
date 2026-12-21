mod common;

use powerchost_domain::{
    active_lines, amount_in_words, apply_footer_scope, calculate_budget, classic_footer_lines,
    resolved_footer, FooterBreakdown, FooterBreakdownKind, FooterBreakdownRow, FooterLine,
    FooterLineKind, FooterScope,
};

#[test]
fn classic_percent_footer_matches_the_current_totals() {
    let (budget, resources) = common::reference_budget();
    let result = calculate_budget(&budget, &resources).unwrap();

    assert_eq!(result.overhead, "455.78");
    assert_eq!(result.profit, "319.04");
    assert_eq!(result.subtotal, "5332.60");
    assert_eq!(result.tax, "959.87");
    assert_eq!(result.total, "6292.47");
    assert_eq!(result.footer_lines.len(), 6);
    assert_eq!(result.footer_lines[5].amount, "6292.47");
}

#[test]
fn a_valid_formula_updates_the_total_and_an_unknown_variable_fails() {
    let (mut budget, resources) = common::reference_budget();
    budget.footer = resolved_footer(&budget);
    budget.footer.lines.push(FooterLine {
        id: "extra".into(),
        kind: FooterLineKind::Calculation,
        description: "Extra".into(),
        variable: "EX".into(),
        percent: String::new(),
        formula: "CD*2/100".into(),
        bold: false,
        indent: 0,
        ignore_in_polynomial: false,
        breakdown: None,
    });
    let last = budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "PT")
        .unwrap();
    last.formula = "ST+IGV+EX".into();

    let result = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(result.total, "6383.63");

    budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "EX")
        .unwrap()
        .formula = "NOPE+1".into();
    let error = calculate_budget(&budget, &resources).unwrap_err();
    assert!(error.contains("NOPE"), "{error}");
}

#[test]
fn a_breakdown_feeds_its_line_and_missing_quantity_stays_pending() {
    let (mut budget, resources) = common::reference_budget();
    budget.footer = resolved_footer(&budget);
    let line = budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "GG")
        .unwrap();
    line.kind = FooterLineKind::Breakdown;
    line.formula.clear();
    line.breakdown = Some(FooterBreakdown {
        rows: vec![FooterBreakdownRow {
            id: "r1".into(),
            kind: FooterBreakdownKind::Resource,
            code: "MAT".into(),
            description: "Material".into(),
            unit: "glb".into(),
            people: String::new(),
            time: String::new(),
            participation: String::new(),
            quantity: "2".into(),
            price: "10.00".into(),
            resource_id: None,
            analysis_id: None,
        }],
    });

    let result = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(result.overhead, "20.00");

    budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "GG")
        .unwrap()
        .breakdown
        .as_mut()
        .unwrap()
        .rows[0]
        .quantity
        .clear();
    let preview = powerchost_domain::preview_budget(&budget, &resources).unwrap();
    assert!(preview.totals.footer_lines.iter().any(|line| line.pending));
}

#[test]
fn total_in_words_uses_spanish_and_scope_copies_lines() {
    assert_eq!(
        amount_in_words("6292.47", "PEN"),
        "SEIS MIL DOSCIENTOS NOVENTA Y DOS CON 47/100 SOLES"
    );

    let (mut budget, _) = common::reference_budget();
    budget.footer = resolved_footer(&budget);
    apply_footer_scope(
        &mut budget.footer,
        FooterScope::PerSubBudget,
        &budget
            .sub_budgets
            .iter()
            .map(|sub| sub.id.clone())
            .collect::<Vec<_>>(),
    );
    assert_eq!(budget.footer.scope, FooterScope::PerSubBudget);
    assert_eq!(budget.footer.sub_footers.len(), 1);
    assert_eq!(
        budget.footer.sub_footers[0].lines.len(),
        classic_footer_lines(&budget.footer, false).len()
    );

    apply_footer_scope(
        &mut budget.footer,
        FooterScope::SummaryOnly,
        &budget
            .sub_budgets
            .iter()
            .map(|sub| sub.id.clone())
            .collect::<Vec<_>>(),
    );
    let visible = active_lines(
        &budget.footer,
        budget.sub_budgets.first().map(|sub| sub.id.as_str()),
    );
    assert_eq!(visible.len(), 1);
    assert_eq!(visible[0].variable, "CD");
}

#[test]
fn ignoring_overhead_in_polynomial_keeps_the_footer_amount() {
    let (mut budget, resources) = common::reference_budget();
    budget.footer = resolved_footer(&budget);
    budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "GG")
        .unwrap()
        .ignore_in_polynomial = true;
    let result = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(result.overhead, "455.78");
    assert_eq!(result.total, "6292.47");
}
