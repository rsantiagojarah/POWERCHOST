use powerchost_domain::{
    Analysis, Budget, BudgetStatus, Component, ComponentMode, Footer, Node, NodeKind, Price,
    Resource, ResourceKind, SubBudget,
};

pub fn reference_budget() -> (Budget, Vec<Resource>) {
    let resources = vec![
        resource("capataz", "Capataz", "HH", ResourceKind::Labor),
        resource("operario", "Operario", "HH", ResourceKind::Labor),
        resource("peon", "Peón", "HH", ResourceKind::Labor),
        resource(
            "herramientas",
            "Herramientas manuales",
            "%MO",
            ResourceKind::Equipment,
        ),
        resource("compactador", "Compactador", "HM", ResourceKind::Equipment),
    ];
    let budget = Budget {
        id: "presupuesto-456".into(),
        name: "Presupuesto de referencia".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![SubBudget {
            id: "infraestructura".into(),
            name: "Infraestructura".into(),
            nodes: vec![
                item("puente", "02.01.02", "241.96", "titulo-hijo"),
                item("muro", "03.01.01.02", "211.55", "titulo-padre"),
                title("titulo-padre", None),
                title("titulo-hijo", Some("titulo-padre")),
            ],
        }],
        prices: vec![
            price("capataz", "31.85"),
            price("operario", "28.95"),
            price("peon", "20.54"),
            price("compactador", "25"),
        ],
        analyses: vec![Analysis {
            id: "43548".into(),
            code: None,
            own_code: String::new(),
            origin: None,
            name: "Perfilado, nivelación y compactado".into(),
            unit: "M2".into(),
            productivity: "80".into(),
            components: vec![
                component("herramientas", ComponentMode::PercentLabor, "3"),
                component("capataz", ComponentMode::Crew, "0.1"),
                component("operario", ComponentMode::Crew, "1"),
                component("peon", ComponentMode::Crew, "2"),
                component("compactador", ComponentMode::Crew, "1"),
            ],
        }],
        footer: Footer {
            overhead_percent: "10".into(),
            profit_percent: "7".into(),
            tax_percent: "18".into(),
        },
    };
    (budget, resources)
}

fn resource(id: &str, name: &str, unit: &str, kind: ResourceKind) -> Resource {
    Resource {
        id: id.into(),
        code: id.into(),
        name: name.into(),
        unit: unit.into(),
        kind,
        unified_index: None,
    }
}

fn price(id: &str, amount: &str) -> Price {
    Price {
        resource_id: id.into(),
        amount: amount.into(),
    }
}

fn component(id: &str, mode: ComponentMode, factor: &str) -> Component {
    Component {
        sub_analysis_id: None,
        id: id.into(),
        resource_id: id.into(),
        mode,
        factor: factor.into(),
    }
}

fn item(id: &str, code: &str, quantity: &str, parent: &str) -> Node {
    Node {
        id: id.into(),
        parent_id: Some(parent.into()),
        kind: NodeKind::Item,
        code: code.into(),
        name: "Perfilado".into(),
        unit: "M2".into(),
        quantity: quantity.into(),
        analysis_id: Some("43548".into()),
        measurements: vec![],
    }
}

fn title(id: &str, parent: Option<&str>) -> Node {
    Node {
        id: id.into(),
        parent_id: parent.map(str::to_owned),
        kind: NodeKind::Title,
        code: id.into(),
        name: id.into(),
        unit: String::new(),
        quantity: "0".into(),
        analysis_id: None,
        measurements: vec![],
    }
}
