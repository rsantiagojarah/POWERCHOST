use calamine::{open_workbook_auto, Data, Reader};
use powerchost_reports::{export_planning_grid, PlanningGrid};
use serde_json::json;
use std::time::Instant;

#[test]
#[ignore = "Medición manual de escritura directa a disco, sin abrir Excel"]
fn measure_planning_xlsx() {
    let temp = tempfile::tempdir().unwrap();
    let rows: Vec<_> = (1..=217)
        .map(|i| {
            json!({
                "kind":"item", "depth":2,
                "cells":[format!("01.{i:03}"),format!("Partida {i}"),"und","2.00","0.038","52.6316","3","18"]
            })
        })
        .collect();
    let grid: PlanningGrid = serde_json::from_value(json!({
        "title":"Tiempos para programación","project":"Proyecto","location":"Lima","client":"Prueba",
        "date":"2026-12-20","unit":"días","budget":"Obra","curve":false,"curve_series_count":0,
        "columns":["Ítem","Descripción","Unidad","Metrado","Rend.","Tu","Nc","Tiempo"],
        "rows":rows
    }))
    .unwrap();
    let mut times = Vec::new();
    for i in 1..=5 {
        let path = temp.path().join(format!("tiempos-{i}.xlsx"));
        let start = Instant::now();
        export_planning_grid(&grid, &path).unwrap();
        times.push(start.elapsed());
        let mut book = open_workbook_auto(&path).unwrap();
        let range = book.worksheet_range("Programación").unwrap();
        for row in 1..=217 {
            assert_eq!(range[(5 + row, 0)], Data::String(format!("01.{row:03}")));
            assert_eq!(range[(5 + row, 5)], Data::Float(52.6316));
            assert_eq!(range[(5 + row, 7)], Data::Float(18.0));
        }
    }
    times.sort_unstable();
    println!("XLSX 217 x 8, mediana {:?}, tiempos {times:?}", times[2]);
}
