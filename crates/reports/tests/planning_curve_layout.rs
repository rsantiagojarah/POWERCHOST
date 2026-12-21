use calamine::{open_workbook_auto, Data, Reader};
use powerchost_reports::{export_planning_grid, PlanningGrid};
use serde_json::json;
use std::{fs::File, io::Read};

#[test]
fn curve_cover_uses_the_budget_and_reference_table_for_money_and_hours() {
    for (unit, suffix, heading, color) in [
        ("PEN", "", "Avance Programado", "0000FF"),
        (
            "HH",
            " Físico (Horas Hombre)",
            "Avance Programado HH",
            "00BF00",
        ),
    ] {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(format!("curva-{unit}.xlsx"));
        let grid: PlanningGrid = serde_json::from_value(json!({
            "title":"Curva S", "project":"Obra de riego", "location":"Lima",
            "client":"Cooperativa", "letterhead_left":"Equipo", "letterhead_right":"Revisión",
            "date":"2025-08-10","unit":unit,"budget":"Obra","curve":true,"curve_series_count":1,
            "columns":["Fecha de corte","Programada · Cada 30 días (%)","Acumulado"],
            "rows":[
                {"kind":"item","depth":0,"cells":["2025-09-01","0","0"]},
                {"kind":"item","depth":0,"cells":["2025-09-06","23.5","47"]},
                {"kind":"item","depth":0,"cells":["2025-09-19","100","200"]}
            ]
        }))
        .unwrap();
        export_planning_grid(&grid, &path).unwrap();
        let mut book = open_workbook_auto(&path).unwrap();
        assert_eq!(book.sheet_names(), ["SP0", "Datos de curva"]);
        assert_eq!(
            book.sheets_metadata()[0].visible,
            calamine::SheetVisible::Visible
        );
        assert_eq!(
            book.sheets_metadata()[1].visible,
            calamine::SheetVisible::Hidden
        );
        let data = book.worksheet_range("Datos de curva").unwrap();
        assert_eq!(data[(8, 2)], Data::Float(200.));
        let table = book.worksheet_range("SP0").unwrap();
        for (r, c, text) in [
            (0, 0, "Equipo"),
            (0, 9, "Revisión"),
            (2, 2, "Obra de riego"),
            (3, 2, "Cooperativa"),
            (4, 2, "Lima"),
            (4, 9, "Agosto - 2025"),
            (34, 1, "N"),
            (34, 2, "Fecha Corte"),
            (34, 3, heading),
        ] {
            assert_eq!(table[(r, c)], Data::String(text.into()));
        }
        assert_eq!(
            table[(1, 0)],
            Data::String(format!("Curva ''S'' - Avance de Obra{suffix}"))
        );
        assert_eq!(table[(36, 1)], Data::Empty);
        assert_eq!(table[(37, 1)], Data::Float(1.));
        assert!(matches!(table[(37, 2)], Data::DateTime(_)));
        assert_eq!(table[(37, 3)], Data::Float(0.235));
        assert_eq!(table[(38, 3)], Data::Float(1.));
        let mut archive = zip::ZipArchive::new(File::open(path).unwrap()).unwrap();
        let mut part = |name: &str| {
            let mut xml = String::new();
            archive
                .by_name(name)
                .unwrap()
                .read_to_string(&mut xml)
                .unwrap();
            xml
        };
        let sheet = part("xl/worksheets/sheet1.xml");
        assert!(sheet.contains(r#"paperSize="9" scale="95" orientation="portrait""#));
        assert!(sheet.contains(r#"horizontalCentered="1""#));
        assert!(sheet.contains(r#"width="10.6640625""#));
        assert!(sheet.contains(r#"ht="16.05""#));
        let chart = part("xl/charts/chart1.xml");
        assert!(!chart.contains("Programación"));
        assert!(chart.contains("Datos de curva"));
        assert!(chart.contains(&format!(r#"srgbClr val="{color}""#)));
        assert!(chart.contains("<c:scatterChart>"));
        assert!(chart.contains("<c:v>23.5</c:v>"));
    }
}

#[test]
fn comparison_table_retains_custom_names_gaps_and_all_cuts() {
    let tmp = tempfile::tempdir().unwrap();
    let path = tmp.path().join("comparacion.xlsx");
    let mut rows = Vec::new();
    for i in 0..=10 {
        let date = format!("2027-03-{:02}", i + 1);
        let a = (i * 10).to_string();
        let b = if i % 2 == 0 { a.as_str() } else { "" };
        rows.push(json!({"kind":"item","depth":0,"cells":[date,a,b]}));
    }
    let grid: PlanningGrid = serde_json::from_value(json!({
        "title":"Curva S","project":"Proyecto","client":"Cooperativa","location":"Lima",
        "date":"2027-03-01","unit":"HH","budget":"Obra","curve":true,"curve_series_count":2,
        "columns":["Fecha de corte","Equipo A (%)","Equipo B (%)"],"rows":rows
    }))
    .unwrap();
    export_planning_grid(&grid, &path).unwrap();
    let table = open_workbook_auto(&path)
        .unwrap()
        .worksheet_range("SP0")
        .unwrap();
    assert_eq!(table[(0, 0)], Data::String("Cooperativa".into()));
    assert_eq!(table[(34, 3)], Data::String("Equipo A".into()));
    assert_eq!(table[(34, 4)], Data::String("Equipo B".into()));
    assert_eq!(table[(37, 3)], Data::Float(0.1));
    assert_eq!(table[(37, 4)], Data::Empty);
    assert_eq!(table[(46, 1)], Data::Float(10.));
    assert_eq!(table[(46, 4)], Data::Float(1.));
}
