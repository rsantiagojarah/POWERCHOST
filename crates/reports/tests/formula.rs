use calamine::{open_workbook, Data, Reader, Xlsx};
use powerchost_formula::{FormulaDefinition, FormulaResult, Incidence, IndexGroup, MonomialResult};
use powerchost_reports::{export_formula, FormulaReport};

fn incidence(index: &str, amount: &str) -> Incidence {
    Incidence {
        index: index.into(),
        amount: amount.into(),
        percent: amount.into(),
    }
}

fn report() -> FormulaReport {
    FormulaReport {
        project: "Obra de prueba".into(),
        client: "Cliente".into(),
        location: "Lima".into(),
        cost_date: "2026-04-01".into(),
        budget: "Revisión 1".into(),
        currency: "PEN".into(),
        code: "001".into(),
        sub_budgets: vec!["01 Infraestructura".into(), "02 Acabados".into()],
        names: [("05".into(), "Agregado grueso".into())].into(),
        definition: FormulaDefinition {
            name: "=2+2".into(),
            groups: vec![IndexGroup {
                representative: "05".into(),
                members: vec!["39".into()],
            }],
            ..Default::default()
        },
        result: FormulaResult {
            raw: vec![
                incidence("05", "15"),
                incidence("21", "75"),
                incidence("39", "10"),
            ],
            grouped: vec![incidence("05", "25"), incidence("21", "75")],
            monomials: vec![MonomialResult {
                symbol: "".into(),
                coefficient: "1.000".into(),
                percent: "100".into(),
                amount: "100".into(),
                indices: vec!["05".into(), "21".into()],
                shares: vec!["25".into(), "75".into()],
            }],
            total_coefficient: "1.000".into(),
            expression: "K =".into(),
        },
    }
}

#[test]
fn reopens_numeric_shares_and_hierarchical_incidences_without_duplicating_factors() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("formula.xlsx");
    export_formula(&report(), &path).unwrap();
    let mut book: Xlsx<_> = open_workbook(path).unwrap();
    assert_eq!(book.sheet_names(), ["Fórmula", "Agrupamiento"]);
    let formula = book.worksheet_range("Fórmula").unwrap();
    let groups = book.worksheet_range("Agrupamiento").unwrap();
    for sheet in [&formula, &groups] {
        for expected in [
            "Obra de prueba",
            "2026-04-01",
            "001",
            "=2+2",
            "01 Infraestructura",
            "02 Acabados",
        ] {
            assert!(
                sheet
                    .used_cells()
                    .any(|(_, _, value)| *value == Data::String(expected.into())),
                "{expected}"
            );
        }
    }
    let i = formula
        .rows()
        .position(|row| row[0] == Data::String("Monomio".into()))
        .unwrap()
        + 1;
    assert_eq!(formula[(i, 0)], Data::Empty);
    assert!(formula[(i + 4, 0)].to_string().contains("incompleta"));
    assert_eq!(formula[(i, 1)], Data::Float(1.0));
    assert_eq!(formula[(i, 2)], Data::Float(0.25));
    assert_eq!(formula[(i, 3)], Data::String("05".into()));
    assert_eq!(formula[(i, 4)], Data::String("Agregado grueso".into()));
    assert_eq!(formula[(i + 1, 1)], Data::Empty);
    assert_eq!(formula[(i + 1, 2)], Data::Float(0.75));
    assert_eq!(formula[(i + 2, 1)], Data::Float(1.0));
    assert_eq!(
        formula[(i + 3, 0)],
        Data::String(report().result.expression)
    );
    assert_eq!(groups[(i, 0)], Data::String("05".into()));
    assert_eq!(groups[(i, 3)], Data::Float(0.15));
    assert_eq!(groups[(i, 2)], Data::Float(0.25));
    assert_eq!(groups[(i + 1, 0)], Data::String("39".into()));
    assert_eq!(groups[(i + 1, 4)], Data::String("05".into()));
    assert_eq!(groups[(i + 1, 3)], Data::Float(0.1));
    assert_eq!(groups[(i + 1, 2)], Data::Empty);
    assert_eq!(groups[(i + 2, 0)], Data::String("21".into()));
}

#[test]
fn displays_distinct_symbols_in_definition_order_and_keeps_the_decimal_factors() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("dos.xlsx");
    let mut report = report();
    report.result.monomials = [("C", "21", "0.750", "75"), ("A", "05", "0.250", "25")]
        .into_iter()
        .map(|(symbol, index, coefficient, percent)| MonomialResult {
            symbol: symbol.into(),
            coefficient: coefficient.into(),
            percent: percent.into(),
            amount: percent.into(),
            indices: vec![index.into()],
            shares: vec!["100".into()],
        })
        .collect();
    report.result.expression = "K = 0.750 × (Cr / C0) + 0.250 × (Ar / A0)".into();
    export_formula(&report, &path).unwrap();
    let mut book: Xlsx<_> = open_workbook(path).unwrap();
    let sheet = book.worksheet_range("Fórmula").unwrap();
    let i = sheet
        .rows()
        .position(|row| row[0] == Data::String("C".into()))
        .unwrap();
    assert_eq!(sheet[(i, 1)], Data::Float(0.75));
    assert_eq!(sheet[(i, 2)], Data::Float(1.0));
    assert_eq!(sheet[(i, 4)], Data::String("Sin descripción".into()));
    assert_eq!(sheet[(i, 5)], Data::Float(0.75));
    assert_eq!(sheet[(i + 1, 0)], Data::String("A".into()));
    assert_eq!(sheet[(i + 1, 1)], Data::Float(0.25));
    assert_eq!(sheet[(i + 1, 6)], Data::Float(25.0));
}

#[test]
fn prevents_overwrite_and_rejects_missing_shares() {
    let dir = tempfile::tempdir().unwrap();
    let existing = dir.path().join("existente.xlsx");
    std::fs::write(&existing, "original").unwrap();
    assert!(export_formula(&report(), &existing).is_err());
    assert_eq!(std::fs::read_to_string(existing).unwrap(), "original");
    let absent = dir.path().join("nuevo.xlsx");
    let mut incomplete = report();
    incomplete.result.monomials[0].shares.pop();
    assert!(export_formula(&incomplete, &absent).is_err());
    assert!(!absent.exists());
}
