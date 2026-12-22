use calamine::{open_workbook, Data, Range, Reader, Xlsx};
use powerchost_domain::{
    calculate_budget, Analysis, Component, ComponentMode, Project, ProjectCatalogs,
};

use crate::{export_print, PrintSelection};

#[path = "../../../../domain/tests/common/mod.rs"]
mod common;

fn value(sheet: &Range<Data>, row: u32, column: u32) -> String {
    sheet
        .get_value((row - 1, column - 1))
        .unwrap_or(&Data::Empty)
        .to_string()
}

#[test]
fn budget_and_analysis_use_engine_totals_for_titles_crews_and_subanalyses() {
    let (mut budget, resources) = common::reference_budget();
    budget.analyses[0].components.push(Component {
        id: "aporte-subpartida".into(),
        resource_id: String::new(),
        sub_analysis_id: Some("sub".into()),
        mode: ComponentMode::Quantity,
        factor: "2".into(),
    });
    budget.analyses.push(Analysis {
        id: "sub".into(),
        code: Some(52),
        own_code: "SP-52".into(),
        origin: None,
        name: "Compactación manual".into(),
        unit: "M2".into(),
        productivity: "0".into(),
        components: vec![Component {
            id: "equipo-directo".into(),
            resource_id: "compactador".into(),
            sub_analysis_id: None,
            mode: ComponentMode::Quantity,
            factor: "0.5".into(),
        }],
    });
    let project = Project {
        id: "obra".into(),
        group_number: None,
        name: "Obra".into(),
        client: "Cliente".into(),
        location: "Cusco".into(),
        folder_id: None,
        budgets: vec![],
        settings: None,
    };
    let selection = PrintSelection {
        budgets: vec!["infraestructura".into()],
        analyses: vec!["infraestructura".into()],
        ..Default::default()
    };
    let directory = tempfile::tempdir().unwrap();
    assert_eq!(
        export_print(
            &project,
            &budget,
            &resources,
            &ProjectCatalogs::default(),
            &[],
            &selection,
            directory.path(),
        )
        .unwrap(),
        2
    );
    let totals = calculate_budget(&budget, &resources).unwrap();
    let node_total = |id: &str| {
        totals
            .nodes
            .iter()
            .find(|n| n.id == id)
            .unwrap()
            .partial
            .parse::<f64>()
            .unwrap()
    };
    let file = directory
        .path()
        .join("03.01 Presupuesto Infraestructura.xlsx");
    let mut book: Xlsx<_> = open_workbook(file).unwrap();
    let sheet = book.worksheet_range("SP1").unwrap();
    assert_eq!(value(&sheet, 13, 1), "titulo-padre");
    // En el ejemplo, muro precede a titulo-hijo dentro de titulo-padre.
    assert_eq!(value(&sheet, 14, 1), "03.01.01.02");
    assert_eq!(value(&sheet, 15, 1), "titulo-hijo");
    assert_eq!(value(&sheet, 16, 1), "02.01.02");
    assert_eq!(
        value(&sheet, 13, 9).parse::<f64>().unwrap(),
        node_total("titulo-padre")
    );
    assert_eq!(
        value(&sheet, 15, 8).parse::<f64>().unwrap(),
        node_total("titulo-hijo")
    );
    assert_eq!(
        value(&sheet, 16, 7).parse::<f64>().unwrap(),
        node_total("puente")
    );
    assert_eq!(
        value(&sheet, 14, 7).parse::<f64>().unwrap(),
        node_total("muro")
    );

    let file = directory
        .path()
        .join("04.01 Analisis de Costos Unitarios Infraestructura.xlsx");
    let mut book: Xlsx<_> = open_workbook(file).unwrap();
    let sheet = book.worksheet_range("SP1").unwrap();
    assert_eq!(value(&sheet, 13, 2), "03.01.01.02");
    assert_eq!(value(&sheet, 13, 10), "80.0000  M2/DIA");
    assert_eq!(value(&sheet, 15, 3), "Mano de Obra");
    assert_eq!(value(&sheet, 16, 6), "0.1");
    assert_eq!(value(&sheet, 20, 3), "Equipo");
    assert_eq!(value(&sheet, 21, 5), "%MO");
    assert_eq!(value(&sheet, 24, 3), "Sub partidas");
    assert_eq!(value(&sheet, 25, 10), "25");
    assert_eq!(
        value(&sheet, 27, 10).parse::<f64>().unwrap(),
        totals.analyses[0].unit_price.parse::<f64>().unwrap()
    );
    assert_eq!(value(&sheet, 30, 2), "Sub Partida   SP-52");
    assert_eq!(value(&sheet, 35, 10), "12.5");
    assert_eq!(value(&sheet, 38, 2), "02.01.02");
}
