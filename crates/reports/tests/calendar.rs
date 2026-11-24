use std::fs::{self, File};
use std::io::Read;
use std::path::Path;

use powerchost_calendar::{Calendar, CalendarItem, CalendarTotal, Period};
use powerchost_reports::export_calendar;
use zip::ZipArchive;

#[test]
fn calendar_workbook_contains_the_ranges_and_reconciled_amounts() {
    let root = tempfile::tempdir().unwrap();
    let path = root.path().join("calendario.xlsx");
    export_calendar(&calendar(), "Obra de prueba", "PEN", &path).unwrap();

    let strings = xml(&path, "xl/sharedStrings.xml");
    for label in [
        "Calendario valorizado de avance de obra",
        "Obra de prueba",
        "PEN",
        "01/01/2027 al 30/01/2027",
        "31/01/2027 al 01/02/2027",
        "Presupuesto total",
        "Total acumulado",
    ] {
        assert!(strings.contains(label), "Falta {label}");
    }

    let sheet = xml(&path, "xl/worksheets/sheet1.xml");
    assert_eq!(cell_number(&sheet, "D7"), "2.5");
    assert_eq!(cell_number(&sheet, "E7"), "40");
    assert_eq!(cell_number(&sheet, "F7"), "100");
    assert_eq!(cell_number(&sheet, "G7"), "37.25");
    assert_eq!(cell_number(&sheet, "H7"), "62.75");
    assert_eq!(cell_number(&sheet, "F9"), "118");
    assert_eq!(cell_number(&sheet, "H10"), "118");
}

#[test]
fn existing_files_are_preserved_and_inconsistent_rows_are_rejected() {
    let root = tempfile::tempdir().unwrap();
    let existing = root.path().join("existente.xlsx");
    fs::write(&existing, "archivo original").unwrap();
    assert!(export_calendar(&calendar(), "Obra", "PEN", &existing).is_err());
    assert_eq!(fs::read_to_string(existing).unwrap(), "archivo original");

    let mut invalid = calendar();
    invalid.summary[0].values.pop();
    let absent = root.path().join("nuevo.xlsx");
    let error = export_calendar(&invalid, "Obra", "PEN", &absent).unwrap_err();
    assert!(error.contains("no coinciden con los periodos"));
    assert!(!absent.exists());
}

fn xml(path: &Path, member: &str) -> String {
    let mut archive = ZipArchive::new(File::open(path).unwrap()).unwrap();
    let mut contents = String::new();
    archive
        .by_name(member)
        .unwrap()
        .read_to_string(&mut contents)
        .unwrap();
    contents
}

fn cell_number<'a>(xml: &'a str, coordinate: &str) -> &'a str {
    let (_, body) = xml.split_once(&format!("r=\"{coordinate}\"")).unwrap();
    let (cell, _) = body.split_once("</c>").unwrap();
    let (_, value) = cell.split_once("<v>").unwrap();
    value.split_once("</v>").unwrap().0
}

fn calendar() -> Calendar {
    Calendar {
        periods: vec![
            Period {
                start: "2027-01-01".parse().unwrap(),
                finish: "2027-01-30".parse().unwrap(),
                days: 30,
            },
            Period {
                start: "2027-01-31".parse().unwrap(),
                finish: "2027-02-01".parse().unwrap(),
                days: 2,
            },
        ],
        rows: vec![CalendarItem {
            code: "01.01".into(),
            name: "Partida de prueba".into(),
            unit: "m".into(),
            quantity: "2.5".into(),
            unit_price: "40.00".into(),
            partial: "100.00".into(),
            values: vec!["37.25".into(), "62.75".into()],
        }],
        summary: vec![
            CalendarTotal {
                label: "Presupuesto total",
                total: "118.00".into(),
                values: vec!["43.95".into(), "74.05".into()],
            },
            CalendarTotal {
                label: "Total acumulado",
                total: "118.00".into(),
                values: vec!["43.95".into(), "118.00".into()],
            },
        ],
    }
}
