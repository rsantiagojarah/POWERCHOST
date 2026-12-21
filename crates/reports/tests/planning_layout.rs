use calamine::{open_workbook_auto, Data, Reader};
use powerchost_reports::{export_planning_grid, PlanningGrid};
use serde_json::{json, Value};
use std::{io::Read, path::Path};

fn sample(layout: &str) -> Value {
    json!({
        "layout":layout, "title":"Avance", "project":"Mejoramiento de infraestructura",
        "location":"Alto Selva Alegre - Arequipa", "client":"Municipalidad",
        "letterhead_left":"Oficina de Obras", "date":"2026-10-15","unit":"PEN",
        "budget":"Obra","curve":false, "curve_series_count":0,
        "columns":["Item","Descripción","Und","Metrado","P. unitario","Parcial",
                   "2027-01-18","2027-02-17","2027-02-27","Total"],
        "periods":[
            {"start":"2026-12-20","finish":"2027-01-18","days":30},
            {"start":"2027-01-19","finish":"2027-02-17","days":30},
            {"start":"2027-02-18","finish":"2027-02-27","days":10}],
        "rows":[
            {"kind":"sub","depth":0,"cells":["","Infraestructura","","","","","","","",""]},
            {"kind":"title","depth":1,"cells":["01","Obras provisionales","","","","","","","",""]},
            {"kind":"item","depth":2,"cells":["01.01.01","Cartel de obra","UND","2","814.77","1629.54","1629.54","0","0","1629.54"]},
            {"kind":"summary","depth":0,"variable":"GG","rate":"10","cells":["","Gastos generales","","","","","162.95","0","0","162.95"]},
            {"kind":"summary","depth":0,"variable":"PT","cells":["","Presupuesto total","","","","","1792.49","0","0","1792.49"]},
            {"kind":"summary","depth":0,"cells":["","Total acumulado","","","","","1792.49","1792.49","1792.49","1792.49"]},
            {"kind":"summary","depth":0,"cells":["","Avance del período (%)","","","","","100","0","0","100"]},
            {"kind":"summary","depth":0,"cells":["","Avance acumulado (%)","","","","","100","100","100","100"]}
        ]
    })
}

fn xml(path: &Path, part: &str) -> String {
    let mut zip = zip::ZipArchive::new(std::fs::File::open(path).unwrap()).unwrap();
    let mut text = String::new();
    zip.by_name(part)
        .unwrap()
        .read_to_string(&mut text)
        .unwrap();
    text
}

fn write(data: Value, path: &Path) {
    let grid: PlanningGrid = serde_json::from_value(data).unwrap();
    export_planning_grid(&grid, path).unwrap();
}

#[test]
fn printing_layout_matches_the_calendar_and_uses_real_numbers() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("valor.xlsx");
    write(sample("value"), &path);
    let mut book = open_workbook_auto(&path).unwrap();
    let r = book.worksheet_range("Calendario Valorizado").unwrap();
    for (pos, label) in [
        ((0, 0), "Oficina de Obras"),
        ((2, 0), "Calendario Valorizado de Avance de Obra"),
        ((6, 1), ": Oct - 2026"),
        ((7, 6), "PLAZO DE EJECUCION"),
        ((8, 6), "30 Días "),
        ((8, 7), "30 Días "),
        ((8, 8), "10 Días "),
        ((8, 9), "TOTAL\n70 Dias"),
        ((10, 1), "INFRAESTRUCTURA"),
        ((12, 0), " 01.01.01"),
        ((18, 1), "PORCENTAJE ACUMULADO"),
    ] {
        assert_eq!(r[pos], Data::String(label.into()));
    }
    assert_eq!(r[(12, 6)], Data::Float(1629.54));
    assert_eq!(r[(14, 3)], Data::String("10 %".into()));
    assert_eq!(r[(15, 5)], Data::Float(1792.49));
    assert_eq!(r[(18, 8)], Data::Float(1.0));
    let styles = xml(&path, "xl/styles.xml");
    for token in ["Times New Roman", "Arial Narrow", "hair", "medium", "0.00%"] {
        assert!(styles.contains(token), "{token}");
    }
    let sheet = xml(&path, "xl/worksheets/sheet1.xml");
    assert!(styles.contains("centerContinuous"));
    for size in [
        r#"width="9.77734375""#,
        r#"width="9.109375""#,
        r#"ht="27.6""#,
        r#"defaultRowHeight="10.2""#,
    ] {
        assert!(sheet.contains(size), "{size}");
    }
    assert!(sheet.contains("landscape") && sheet.contains("scale=\"85\""));
    assert_eq!(r[(18, 9)], Data::Empty);
}

#[test]
fn mixed_sheet_keeps_money_and_physical_quantities_separate() {
    let mut data = sample("mixed");
    data["rows"].as_array_mut().unwrap().truncate(3);
    data["rows"][2]["cells"][6] = json!("2");
    data["rows"][2]["cells"][9] = json!("2");
    data["rows"][2]["valued"] = json!(["1629.54", "0", "0"]);
    data["rows"].as_array_mut().unwrap().push(json!({
        "kind":"resource","depth":3,"cells":["47 00006","Capataz","HH","1.6","31.85","50.96","1.6","0","0","1.6"],
        "valued":["50.96","0","0"]
    }));
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("mixto.xlsx");
    write(data, &path);
    let mut book = open_workbook_auto(&path).unwrap();
    let m = book.worksheet_range("Calendario Valorizado").unwrap();
    let q = book.worksheet_range("Cantidades").unwrap();
    assert_eq!(m[(12, 6)], Data::Float(1629.54));
    assert_eq!(m[(13, 6)], Data::Float(50.96));
    assert_eq!(m[(13, 9)], Data::Float(50.96));
    assert_eq!(q[(12, 6)], Data::Float(2.0));
    assert_eq!(q[(13, 6)], Data::Float(1.6));
}

#[test]
fn dated_and_single_period_reports_use_dynamic_ranges() {
    let dir = tempfile::tempdir().unwrap();
    for (layout, title) in [
        ("hh", "Calendario de Avance Físico de Obra"),
        ("resources", "Calendario de Utilizacion de Recursos"),
        (
            "quantities",
            "Calendario de Utilizacion de Recursos Por Cantidad",
        ),
    ] {
        let mut data = sample(layout);
        data["dated"] = json!(true);
        data["periods"].as_array_mut().unwrap().truncate(1);
        data["columns"].as_array_mut().unwrap().drain(7..9);
        data["rows"] = json!([]);
        let path = dir.path().join(format!("{layout}.xlsx"));
        write(data, &path);
        let mut book = open_workbook_auto(&path).unwrap();
        let r = book.worksheet_range("Calendario Valorizado").unwrap();
        assert_eq!(r[(2, 0)], Data::String(title.into()));
        let caption = if layout == "hh" {
            "HORAS HOMBRE"
        } else {
            "PLAZO DE EJECUCION"
        };
        assert_eq!(r[(7, 6)], Data::String(caption.into()));
        assert_eq!(
            r[(8, 6)],
            Data::String("20/12/2026\n18/01/2027\n30 Días".into())
        );
        assert_eq!(
            r[(8, 7)],
            Data::String(
                if layout == "hh" {
                    "Total HH\n30 Dias"
                } else {
                    "TOTAL\n30 Dias"
                }
                .into()
            )
        );
    }
}
#[test]
fn calendar_detail_styles_and_hierarchy_follow_the_budget() {
    let dir = tempfile::tempdir().unwrap();
    for layout in ["value", "mixed", "hh", "resources", "quantities"] {
        let mut data = sample(layout);
        let rows = data["rows"].as_array_mut().unwrap();
        rows.truncate(3);
        rows[2]["depth"] = json!(3);
        rows.insert(
            2,
            json!({"kind":"title","depth":2,"cells":["01.01","Temporal","","","","","","","",""]}),
        );
        let mut resource = json!({"kind":"resource","depth":1,"cells":["AB123","Recurso","HH","4","25","100","75","25","0","100"]});
        match layout {
            "resources" | "quantities" => {
                if layout == "quantities" {
                    resource["cells"] =
                        json!(["AB123", "Recurso", "HH", "4", "25", "100", "3", "1", "0", "4"]);
                }
                rows.clear();
                rows.push(json!({"kind":"title","depth":0,"cells":["","Mano de obra","","","","","","","",""]}));
                rows.push(resource);
            }
            "mixed" => {
                rows[3]["valued"] = json!(["1629.54", "0", "0"]);
                resource["depth"] = json!(4);
                resource["valued"] = json!(["75", "25", "0"]);
                rows.push(resource);
            }
            "hh" => {
                rows.push(json!({"kind":"total","depth":0,"cells":["","Total horas hombre","","","","12","8","4","0","12"]}));
                rows.push(json!({"kind":"summary","depth":0,"cells":["","Horas hombre acumuladas","","","","","8","12","12","12"]}));
            }
            _ => {}
        }
        let path = dir.path().join(format!("full-{layout}.xlsx"));
        write(data, &path);
        let mut book = open_workbook_auto(&path).unwrap();
        let r = book.worksheet_range("Calendario Valorizado").unwrap();
        if matches!(layout, "resources" | "quantities") {
            assert_eq!(r[(11, 0)], Data::String("AB123".into()));
            assert_eq!(
                r[(11, 6)],
                Data::Float(if layout == "resources" { 75. } else { 3. })
            );
        } else {
            assert_eq!(r[(13, 0)], Data::String(" 01.01.01".into()));
            assert!(xml(&path, "xl/styles.xml").contains(r#"indent="5""#));
        }
        if layout == "hh" {
            assert_eq!(r[(16, 1)], Data::String("TOTAL ACUMULADO".into()));
            assert_eq!(r[(16, 8)], Data::Float(12.));
        }
    }
}

#[test]
fn incompatible_rows_are_rejected_without_writing_a_file() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("invalid.xlsx");
    for layout in ["resources", "mixed", "quantities"] {
        let grid: PlanningGrid = serde_json::from_value(sample(layout)).unwrap();
        assert!(export_planning_grid(&grid, &path).is_err());
        assert!(!path.exists());
    }
}
