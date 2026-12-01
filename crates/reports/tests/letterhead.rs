use std::fs::File;
use std::io::Read;

use powerchost_domain::{Budget, BudgetStatus, Footer};
use powerchost_reports::{export_budget_with_letterhead, BudgetLetterhead};
use zip::ZipArchive;

fn budget() -> Budget {
    Budget {
        id: "prueba".into(),
        name: "Prueba de membrete".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![],
        prices: vec![],
        analyses: vec![],
        footer: Footer {
            overhead_percent: "0".into(),
            profit_percent: "0".into(),
            tax_percent: "0".into(),
        },
    }
}

#[test]
fn writes_both_literal_letterheads_in_the_printed_excel_headers() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("membrete.xlsx");
    let letterhead = BudgetLetterhead {
        letterhead_left: "Costos & Obra".into(),
        letterhead_right: "Oficina técnica".into(),
    };
    export_budget_with_letterhead(&budget(), &[], &path, Some(&letterhead)).unwrap();
    let mut archive = ZipArchive::new(File::open(path).unwrap()).unwrap();
    for number in 1..=3 {
        let mut sheet = String::new();
        archive
            .by_name(&format!("xl/worksheets/sheet{number}.xml"))
            .unwrap()
            .read_to_string(&mut sheet)
            .unwrap();
        assert!(sheet.contains("&amp;LCostos &amp;&amp; Obra&amp;ROficina técnica"));
    }
}
