use calamine::{open_workbook_auto, Reader};
use powerchost_domain::{
    resolved_footer, Budget, BudgetStatus, Footer, FooterLine, FooterLineKind,
};

use powerchost_reports::export_budget;

#[test]
fn workbook_lists_the_current_footer_lines() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("pie.xlsx");
    let mut budget = Budget {
        id: "prueba".into(),
        name: "Prueba de pie".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![],
        prices: vec![],
        analyses: vec![],
        footer: Footer::classic("10", "7", "18"),
    };
    budget.footer = resolved_footer(&budget);
    budget.footer.lines.push(FooterLine {
        id: "extra".into(),
        kind: FooterLineKind::Calculation,
        description: "Linea propia del pie".into(),
        variable: "EX".into(),
        percent: String::new(),
        formula: "0".into(),
        bold: false,
        indent: 0,
        ignore_in_polynomial: false,
        breakdown: None,
    });

    export_budget(&budget, &[], &path).unwrap();
    let mut workbook = open_workbook_auto(path).unwrap();
    let sheet = workbook.worksheet_range("Presupuesto").unwrap();
    let text = sheet
        .rows()
        .flatten()
        .map(|cell| cell.to_string())
        .collect::<Vec<_>>()
        .join(" ");
    assert!(text.contains("Linea propia del pie"), "{text}");
    assert!(text.contains("Presupuesto total"), "{text}");
}
