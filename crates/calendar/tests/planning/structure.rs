use powerchost_domain::{classic_footer_lines, FooterLine, FooterLineKind, FooterLineTotals};

use super::*;

#[test]
fn conserva_jerarquia_y_respeta_el_pie_configurado() {
    let (mut budget, _, schedule, resources) = resource_case();
    let nodes = &mut budget.sub_budgets[0].nodes;
    nodes[0].parent_id = Some("title".into());
    nodes.push(Node {
        id: "title".into(),
        parent_id: None,
        kind: NodeKind::Title,
        code: "00".into(),
        name: "Título".into(),
        unit: String::new(),
        quantity: "0".into(),
        analysis_id: None,
        measurements: vec![],
    });
    budget.footer.lines = classic_footer_lines(&budget.footer, false);
    budget.footer.lines.push(FooterLine {
        id: "discount".into(),
        kind: FooterLineKind::Calculation,
        description: "Descuento".into(),
        variable: "DESC".into(),
        percent: String::new(),
        formula: "0-1".into(),
        bold: false,
        indent: 0,
        ignore_in_polynomial: false,
        breakdown: None,
    });
    budget.footer.lines[5].formula = "ST+IGV+DESC".into();
    let totals = calculate_budget(&budget, &resources).unwrap();
    let report = planning_report(
        &budget,
        &resources,
        &totals,
        &schedule,
        "",
        "",
        &PlanningOptions::default(),
        "value",
    )
    .unwrap();
    assert_eq!(
        report.rows[..3]
            .iter()
            .map(|row| (row.kind.as_str(), row.depth))
            .collect::<Vec<_>>(),
        [("sub", 0), ("title", 1), ("item", 2)]
    );
    assert_eq!(report.rows[0].cells.last(), report.rows[2].cells.last());
    assert_eq!(report.rows[1].cells.last(), report.rows[2].cells.last());
    let discount = report
        .rows
        .iter()
        .find(|row| row.cells[1] == "Descuento")
        .unwrap();
    assert_eq!(discount.cells.last().unwrap(), "-1.00");
    assert_eq!(report.cumulative.last().unwrap(), &totals.total);
    let cumulative = report
        .rows
        .iter()
        .find(|row| row.cells[1] == "Avance acumulado (%)")
        .unwrap();
    assert_eq!(&cumulative.cells[6..9], report.percent);
    assert!(report
        .rows
        .iter()
        .all(|row| row.cells.len() == report.columns.len()));
}

#[test]
fn concilia_formula_compuesta_corte_a_corte() {
    let (mut budget, mut totals, mut schedule) = value_case();
    totals.nodes[0].partial = "0.02".into();
    totals.direct_cost = "0.02".into();
    totals.total = "0.04".into();
    schedule.tasks[0].start = "2026-01-01".into();
    schedule.tasks[0].finish = "2026-01-02".into();
    schedule.tasks[0].duration_minutes = 2;
    schedule.tasks[0].days = ["2026-01-01", "2026-01-02"]
        .into_iter()
        .map(|date| WorkDay {
            date: date.into(),
            minutes: 1,
        })
        .collect();
    for (id, formula, percent, amount) in [
        ("PT", "ST+Y", "", "0.04"),
        ("Y", "ST*%/100", "33.333333", "0.01"),
        ("ST", "CD+X", "", "0.03"),
        ("X", "0.01", "", "0.01"),
        ("CD", "", "", "0.02"),
    ] {
        budget.footer.lines.push(FooterLine {
            id: id.into(),
            kind: FooterLineKind::Calculation,
            description: id.into(),
            variable: id.into(),
            percent: percent.into(),
            formula: formula.into(),
            bold: false,
            indent: 0,
            ignore_in_polynomial: false,
            breakdown: None,
        });
        totals.footer_lines.push(FooterLineTotals {
            id: id.into(),
            amount: amount.into(),
            pending: false,
            details: vec![],
        });
    }
    let options = PlanningOptions {
        period_days: 1,
        ..PlanningOptions::default()
    };
    let report =
        planning_report(&budget, &[], &totals, &schedule, "", "", &options, "value").unwrap();
    let line = |label| {
        &report
            .rows
            .iter()
            .find(|row| row.cells[1] == label)
            .unwrap()
            .cells[6..]
    };
    assert_eq!(line("CD"), ["0.01", "0.01", "0.02"]);
    assert_eq!(line("X"), ["0.01", "0.00", "0.01"]);
    assert_eq!(line("ST"), ["0.02", "0.01", "0.03"]);
    assert_eq!(line("Y"), ["0.01", "0.00", "0.01"]);
    assert_eq!(line("PT"), ["0.03", "0.01", "0.04"]);
    assert_eq!(report.cumulative, ["0.03", "0.04"]);
}
