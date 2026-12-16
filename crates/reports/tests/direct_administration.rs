use calamine::{open_workbook_auto, Data, Reader};
use powerchost_domain::{
    Analysis, Budget, BudgetStatus, Component, ComponentMode, Footer, Node, NodeKind, Price,
    Resource, ResourceKind, SubBudget,
};
use powerchost_reports::export_budget;

#[test]
fn workbook_shows_effective_prices_and_no_footer_tax_for_direct_administration() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("presupuesto.xlsx");
    let (budget, resources) = direct_budget();
    export_budget(&budget, &resources, &path).unwrap();
    let mut workbook = open_workbook_auto(path).unwrap();
    let materials = workbook.worksheet_range("Insumos").unwrap();
    let analyses = workbook.worksheet_range("Análisis unitarios").unwrap();
    let budget = workbook.worksheet_range("Presupuesto").unwrap();

    assert_eq!(materials[(1, 5)], Data::Float(118.0));
    assert_eq!(materials[(1, 6)], Data::Float(118.0));
    assert_eq!(analyses[(2, 4)], Data::Float(118.0));
    assert_eq!(budget[(8, 5)], Data::Float(0.0));
    assert_eq!(budget[(9, 5)], Data::Float(118.0));
}

#[test]
fn workbook_includes_subanalysis_and_leaf_resource() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("subpartida.xlsx");
    let (budget, resources) = direct_budget();
    let mut value = serde_json::to_value(&budget).unwrap();
    let child = value["analyses"][0].clone();
    value["analyses"][0]["components"] = serde_json::json!([{
        "id": "sub", "resource_id": "", "sub_analysis_id": "child", "mode": "quantity", "factor": "0.5"
    }]);
    let mut child = child;
    child["id"] = "child".into();
    child["name"] = "Concreto preparado".into();
    child["components"][0]["id"] = "child-component".into();
    value["analyses"].as_array_mut().unwrap().push(child);
    let budget = serde_json::from_value(value).unwrap();
    export_budget(&budget, &resources, &path).unwrap();
    let mut workbook = open_workbook_auto(path).unwrap();
    let analyses = workbook.worksheet_range("Análisis unitarios").unwrap();
    let materials = workbook.worksheet_range("Insumos").unwrap();
    assert!(analyses.rows().any(|row| row
        .iter()
        .any(|cell| cell.to_string().contains("Concreto preparado"))));
    assert_eq!(analyses[(2, 3)], Data::Float(0.5));
    assert_eq!(analyses[(2, 4)], Data::Float(118.0));
    assert_eq!(analyses[(2, 5)], Data::Float(59.0));
    assert_eq!(materials[(1, 4)], Data::Float(0.5));
    assert_eq!(materials[(1, 6)], Data::Float(59.0));
    assert!(materials
        .rows()
        .flatten()
        .any(|cell| cell.to_string().contains("redondeo de subpartidas")));
}

#[test]
fn xlsx_rounds_nested_resource_amount_before_binary_conversion() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("rounding.xlsx");
    let (mut budget, resources) = direct_budget();
    budget.direct_administration = false;
    budget.prices[0].amount = "1".into();
    let mut leaf = budget.analyses[0].clone();
    leaf.id = "leaf".into();
    let edge = |id: String, target: String, factor: &str| Component {
        id,
        resource_id: String::new(),
        sub_analysis_id: Some(target),
        mode: ComponentMode::Quantity,
        factor: factor.into(),
    };
    let mut children = Vec::new();
    for index in 1..=4 {
        let mut analysis = leaf.clone();
        analysis.id = format!("a{index}");
        analysis.components = vec![edge(format!("leaf{index}"), "leaf".into(), "0.999999")];
        if index < 4 {
            analysis.components.push(edge(
                format!("next{index}"),
                format!("a{}", index + 1),
                "0.000001",
            ));
        }
        children.push(analysis);
    }
    budget.analyses[0].components = vec![
        edge("leaf-root".into(), "leaf".into(), "0.004999"),
        edge("next-root".into(), "a1".into(), "0.000001"),
    ];
    budget.analyses.push(leaf);
    budget.analyses.extend(children);
    export_budget(&budget, &resources, &path).unwrap();
    let mut workbook = open_workbook_auto(path).unwrap();
    let materials = workbook.worksheet_range("Insumos").unwrap();
    assert_eq!(materials[(1, 6)], Data::Float(0.0));
}

fn direct_budget() -> (Budget, Vec<Resource>) {
    let budget = Budget {
        id: "revision".into(),
        name: "Administración directa".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: true,
        consecutive_items: false,
        sub_budgets: vec![SubBudget {
            id: "infraestructura".into(),
            name: "Infraestructura".into(),
            nodes: vec![Node {
                id: "partida".into(),
                kind: NodeKind::Item,
                parent_id: None,
                code: "01".into(),
                name: "Suministro de material".into(),
                unit: "UND".into(),
                quantity: "1".into(),
                analysis_id: Some("apu".into()),
                measurements: Vec::new(),
            }],
        }],
        prices: vec![Price {
            resource_id: "material".into(),
            amount: "100".into(),
        }],
        analyses: vec![Analysis {
            id: "apu".into(),
            code: None,
            own_code: String::new(),
            origin: None,
            name: "Suministro de material".into(),
            unit: "UND".into(),
            productivity: "1".into(),
            components: vec![Component {
                id: "aporte".into(),
                resource_id: "material".into(),
                sub_analysis_id: None,
                mode: ComponentMode::Quantity,
                factor: "1".into(),
            }],
        }],
        footer: Footer {
            overhead_percent: "0".into(),
            profit_percent: "0".into(),
            tax_percent: "18".into(),
        },
    };
    let resources = vec![Resource {
        id: "material".into(),
        code: "MAT01".into(),
        name: "Material".into(),
        unit: "UND".into(),
        kind: ResourceKind::Material,
        unified_index: None,
    }];
    (budget, resources)
}
