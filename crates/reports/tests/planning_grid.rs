use calamine::{open_workbook_auto, Data, Reader, SheetVisible};
use powerchost_reports::{export_planning_grid, PlanningGrid};
use serde_json::json;
use std::{io::Read, path::Path};

#[test]
fn preserves_codes_numeric_times_and_chart_in_native_workbook() {
    let tmp = tempfile::tempdir().unwrap();
    let mut grid = json!({
        "title":"Tiempos para programación","project":"Proyecto","location":"Lima","client":"Prueba",
        "date":"2026-12-20","unit":"días","budget":"Obra","curve":false,"curve_series_count":0,
        "columns":["Ítem","Descripción","Unidad","Metrado","Rend.","Tu","Nc","Tiempo"],
        "rows":[{"kind":"item","depth":2,"cells":["01.02.02","=1+2","und","2.00","0.038","52.6316","3","18"]}]
    });
    let path = tmp.path().join("tiempos.xlsx");
    let times: PlanningGrid = serde_json::from_value(grid.clone()).unwrap();
    export_planning_grid(&times, &path).unwrap();
    assert!(export_planning_grid(&times, &path).is_err());
    let mut book = open_workbook_auto(&path).unwrap();
    let range = book.worksheet_range("Programación").unwrap();
    assert_eq!(range[(6, 0)], Data::String("01.02.02".into()));
    assert_eq!(range[(6, 1)], Data::String("=1+2".into()));
    assert_eq!(range[(6, 5)], Data::Float(52.6316));
    assert_eq!(range[(6, 7)], Data::Float(18.0));

    grid["curve"] = json!(true);
    grid["curve_series_count"] = json!(1);
    grid["columns"] = json!(["Fecha de corte", "Programada (%)", "Acumulado"]);
    grid["rows"] = json!([
       {"kind":"item","depth":0,"cells":["2026-12-20","0","0"]},
       {"kind":"item","depth":0,"cells":["2027-01-18","88.69","3372923.13"]}
    ]);
    let curve = tmp.path().join("curva.xlsx");
    export_planning_grid(&serde_json::from_value(grid.clone()).unwrap(), &curve).unwrap();
    let archive = zip::ZipArchive::new(std::fs::File::open(&curve).unwrap()).unwrap();
    assert!(archive
        .file_names()
        .flatten()
        .any(|n| n == "xl/charts/chart1.xml"));
    grid["rows"][0]["cells"] = json!([]);
    let invalid = tmp.path().join("invalido.xlsx");
    assert!(export_planning_grid(&serde_json::from_value(grid).unwrap(), &invalid).is_err());
    assert!(!invalid.exists());
}

#[test]
fn curve_comparison_plots_each_series_actual_dates_and_values() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("comparación.xlsx");
    let chart = export_curve(
        &path,
        json!([
            ["2026-12-20", "0", "0"],
            ["2026-12-31", "", "40"],
            ["2027-01-18", "60", ""],
            ["2027-01-31", "100", "100"]
        ]),
        2,
    );
    assert!(chart.contains("<c:scatterChart>"));
    assert!(chart.contains(r#"<c:scatterStyle val="lineMarker"/>"#));
    assert!(!chart.contains(r#"<c:plotVisOnly val="1"/>"#));
    assert_eq!(chart.matches("<c:valAx>").count(), 2);
    assert!(chart.contains(r#"formatCode="dd/mm/yyyy""#));
    let series: Vec<_> = chart.split("<c:ser>").skip(1).collect();
    assert_eq!(series.len(), 2);
    assert_eq!(cached_numbers(series[0], "yVal"), [0.0, 60.0, 100.0]);
    assert_eq!(cached_numbers(series[1], "yVal"), [0.0, 40.0, 100.0]);
    let first = cached_numbers(series[0], "xVal");
    let second = cached_numbers(series[1], "xVal");
    assert_eq!(
        first.iter().map(|v| v.floor()).collect::<Vec<_>>(),
        [46376.0, 46405.0, 46418.0]
    );
    assert_eq!(
        second.iter().map(|v| v.floor()).collect::<Vec<_>>(),
        [46376.0, 46387.0, 46418.0]
    );
    assert_ne!(first[1] - first[0], first[2] - first[1]);

    let mut book = open_workbook_auto(&path).unwrap();
    assert!(book
        .sheets_metadata()
        .iter()
        .any(|sheet| { sheet.name == "Datos de curva" && sheet.visible == SheetVisible::Hidden }));
    assert_eq!(book.sheet_names(), ["SP0", "Datos de curva"]);
    let data = book.worksheet_range("Datos de curva").unwrap();
    assert_eq!(data[(7, 0)], Data::String("2026-12-31".into()));
    assert!(data[(7, 1)] == Data::Empty || data[(7, 1)] == Data::String(String::new()));
    assert_eq!(data[(7, 2)], Data::Float(40.0));
}

#[test]
fn curve_keeps_midnight_and_close_for_a_single_day() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("un-día.xlsx");
    let chart = export_curve(
        &path,
        json!([["2026-12-20", "0", "0"], ["2026-12-20", "100", "325"]]),
        1,
    );
    let dates = cached_numbers(&chart, "xVal");
    assert_eq!(dates[0], 46376.0);
    assert!((46376.999..46377.0).contains(&dates[1]));
    assert_eq!(cached_numbers(&chart, "yVal"), [0.0, 100.0]);
}

fn export_curve(path: &Path, rows: serde_json::Value, count: usize) -> String {
    let rows: Vec<_> = rows
        .as_array()
        .unwrap()
        .iter()
        .map(|cells| json!({"kind":"item","depth":0,"cells":cells}))
        .collect();
    let grid: PlanningGrid = serde_json::from_value(json!({
        "title":"Curva S","project":"Proyecto","location":"Lima","client":"Prueba",
        "date":"2026-12-20","unit":"S/","budget":"Obra","curve":true,"curve_series_count":count,
        "columns":["Fecha de corte", "Serie A", "Serie B o importe"], "rows":rows
    }))
    .unwrap();
    export_planning_grid(&grid, path).unwrap();
    let mut archive = zip::ZipArchive::new(std::fs::File::open(path).unwrap()).unwrap();
    let mut chart = String::new();
    archive
        .by_name("xl/charts/chart1.xml")
        .unwrap()
        .read_to_string(&mut chart)
        .unwrap();
    chart
}

fn cached_numbers(series: &str, tag: &str) -> Vec<f64> {
    let (_, data) = series.split_once(&format!("<c:{tag}>")).unwrap();
    let (data, _) = data.split_once(&format!("</c:{tag}>")).unwrap();
    data.split("<c:v>")
        .skip(1)
        .map(|point| point.split_once("</c:v>").unwrap().0.parse().unwrap())
        .collect()
}
