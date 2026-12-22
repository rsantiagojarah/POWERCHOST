#[path = "../../domain/tests/common/mod.rs"]
mod common;
use calamine::{open_workbook, Reader, Xlsx};
use powerchost_domain::{Project, ProjectCatalogs, ProjectSettings};
use powerchost_formula::{FormulaDefinition, Monomial};
use powerchost_reports::{export_print, PrintFormula, PrintSelection};
use std::path::Path;

fn run(path: &Path, multi: bool, selection: &PrintSelection) -> Result<usize, String> {
    let (mut budget, mut resources) = common::reference_budget();
    let nodes = &mut budget.sub_budgets[0].nodes;
    nodes[0].code = "03.10.03.03.04.01".into();
    nodes[1].code = "03.10.03.03.01".into();
    nodes[3].code = "03.10.03.03.04".into();
    nodes[0].name =
        "Concreto en cimientos\ncon una descripción extensa para la partida de prueba".into();
    nodes[1].unit = "Unidad larga".into();
    nodes[0].unit = "Unidad larga".into();
    budget.analyses[0].unit = "Unidad larga".into();
    nodes[3].name = "Obras de concreto armado ".repeat(5);
    for r in &mut resources {
        r.unified_index = Some("39".into());
    }
    let project = Project {
        id: "work".into(),
        name: "=Obra & <Prueba> Perú".into(),
        client: "Entidad".into(),
        location: "Cusco".into(),
        group_number: None,
        folder_id: None,
        budgets: vec![],
        settings: Some(ProjectSettings {
            cost_date: Some("2026-10-01".into()),
            letterhead_left: "A".repeat(if multi { 120 } else { 0 }),
            letterhead_right: "B".repeat(if multi { 120 } else { 0 }),
            ..Default::default()
        }),
    };
    if multi {
        let mut sub = budget.sub_budgets[0].clone();
        sub.id = "next".into();
        sub.name = "Acabados / pisos".into();
        for n in &mut sub.nodes {
            n.id.push('2');
            if let Some(parent) = &mut n.parent_id {
                parent.push('2');
            }
        }
        budget.sub_budgets.push(sub);
    }
    let formulas: Vec<_> = (1..=if multi { 2 } else { 1 })
        .map(|i| PrintFormula {
            id: i.to_string(),
            definition: FormulaDefinition {
                name: format!("F{i}"),
                overhead_profit_index: Some("39".into()),
                monomials: vec![Monomial {
                    symbol: "G".into(),
                    indices: vec!["39".into()],
                }],
                ..Default::default()
            },
        })
        .collect();
    export_print(
        &project,
        &budget,
        &resources,
        &ProjectCatalogs::default(),
        &formulas,
        selection,
        path,
    )
}
fn all(multi: bool) -> PrintSelection {
    let mut subs = vec!["infraestructura".into()];
    let mut formulas = vec!["1".into()];
    if multi {
        subs.push("next".into());
        formulas.push("2".into());
    }
    PrintSelection {
        summary: true,
        expenses: true,
        total_supplies: true,
        budgets: subs.clone(),
        supplies: subs.clone(),
        analyses: subs,
        formulas: formulas.clone(),
        groupings: formulas,
    }
}
#[test]
fn eight_reports_reopen_with_actual_data() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path();
    assert_eq!(run(path, false, &all(false)).unwrap(), 8);
    for file in path.read_dir().unwrap() {
        let p = file.unwrap().path();
        let name = p.file_name().unwrap().to_str().unwrap();
        assert!(!name.starts_with("02"));
        let mut book: Xlsx<_> = open_workbook(&p).unwrap();
        let sheet = if name.starts_with("03") || name.starts_with("04") || name.starts_with("05.") {
            "SP1"
        } else {
            "SP0"
        };
        assert_eq!(book.sheet_names(), [sheet, "Hoja1"]);
        let cells = book.worksheet_range(sheet).unwrap();
        assert!(cells
            .cells()
            .any(|(_, _, c)| c.to_string() == "=Obra & <Prueba> Perú"));
        assert!(cells
            .cells()
            .any(|(_, _, c)| c.to_string() == "Octubre - 2026"));
        let xml = worksheet_xml(&p);
        assert!(xml.contains(r#"<pageSetup paperSize="9" scale="95" orientation="portrait""#));
        assert!(xml.contains("Arial,Cursiva"));
        if name.contains("Insumos") {
            let capataz = xml
                .split("<row ")
                .find(|row| row.contains(">Capataz<"))
                .unwrap();
            assert!(capataz.contains(r#"ht="13.2""#));
        }
        if name.contains("Formula Polinomica") {
            assert_eq!(cells.get_value((20, 2)).unwrap().to_string(), "1");
            assert_eq!(cells.get_value((20, 3)).unwrap().to_string(), "1");
            assert!(cells
                .cells()
                .any(|(_, _, c)| c.to_string().starts_with("K = 1.000")));
        }
        if name.contains("Agrupamiento") {
            assert_eq!(cells.get_value((18, 5)).unwrap().to_string(), "1");
        }
    }
}
#[test]
fn selection_keeps_positions_and_rejects_conflicts_before_writing() {
    let dir = tempfile::tempdir().unwrap();
    let p = dir.path();
    let partial = PrintSelection {
        groupings: vec!["1".into()],
        supplies: vec!["next".into()],
        ..Default::default()
    };
    assert_eq!(run(p, true, &partial).unwrap(), 2);
    let path = p.join("07.01 Agrupamiento Preliminar F1.xlsx");
    let mut book: Xlsx<_> = open_workbook(&path).unwrap();
    let cells = book.worksheet_range("SP0").unwrap();
    assert_eq!(
        cells.get_value((0, 0)).unwrap().to_string(),
        "A".repeat(120)
    );
    assert_eq!(
        cells.get_value((0, 4)).unwrap().to_string(),
        "B".repeat(120)
    );
    let xml = worksheet_xml(&path);
    assert!(xml.contains(r#"ref="A1:D1""#) && xml.contains(r#"ref="E1:H1""#));
    assert_eq!(
        cells.get_value((14, 4)).unwrap().to_string(),
        "Acabados / pisos"
    );
    assert!(p.read_dir().unwrap().any(|e| e
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with("05.02 ")));
    assert!(run(p, true, &all(true)).is_err());
    assert_eq!(p.read_dir().unwrap().count(), 2);
    let fresh = tempfile::tempdir().unwrap();
    assert_eq!(run(fresh.path(), true, &all(true)).unwrap(), 13);
}

fn worksheet_xml(path: &Path) -> String {
    part_xml(path, "xl/worksheets/sheet1.xml")
}

fn part_xml(path: &Path, part: &str) -> String {
    use std::io::Read;
    let mut package = zip::ZipArchive::new(std::fs::File::open(path).unwrap()).unwrap();
    let mut xml = String::new();
    package
        .by_name(part)
        .unwrap()
        .read_to_string(&mut xml)
        .unwrap();
    xml
}

#[test]
fn budget_codes_stay_on_one_line_at_the_original_a4_width() {
    let dir = tempfile::tempdir().unwrap();
    let selected = PrintSelection {
        budgets: vec!["infraestructura".into()],
        ..Default::default()
    };
    assert_eq!(run(dir.path(), false, &selected).unwrap(), 1);
    let path = dir.path().join("03.01 Presupuesto Infraestructura.xlsx");
    let xml = worksheet_xml(&path);
    assert!(xml.contains(r#"<col min="1" max="1" width="8.33203125""#));
    assert!(xml.contains(r#"paperSize="9" scale="95" orientation="portrait""#));
    let styles = part_xml(&path, "xl/styles.xml");
    let formats = styles.split_once("<cellXfs ").unwrap().1;
    for code in [
        "titulo-padre",
        "03.10.03.03.01",
        "03.10.03.03.04",
        "03.10.03.03.04.01",
    ] {
        let row = xml
            .split("<row ")
            .find(|r| r.contains(&format!(">{code}<")))
            .unwrap();
        assert!(
            row.contains(r#"ht="10.2" customHeight="1""#) && !row.contains('\n'),
            "La fila {code} debe conservar el alto fijo de 10,2 puntos"
        );
        let index: usize = row
            .split_once(" s=\"")
            .unwrap()
            .1
            .split('"')
            .next()
            .unwrap()
            .parse()
            .unwrap();
        let xf = formats.split("<xf ").nth(index + 1).unwrap();
        assert!(
            xf.contains(r#"shrinkToFit="1""#) && !xf.contains("wrapText"),
            "{code}: {xf}"
        );
    }
}
#[test]
fn invalid_batches_do_not_write() {
    let dir = tempfile::tempdir().unwrap();
    assert!(run(dir.path(), false, &Default::default()).is_err());
    assert!(run(&dir.path().join("missing"), false, &all(false)).is_err());
    assert!(run(dir.path(), false, &all(true)).is_err());
    assert_eq!(dir.path().read_dir().unwrap().count(), 0);
}
