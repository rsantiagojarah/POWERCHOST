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
