use powerchost_domain::{
    Analysis, Budget, BudgetStatus, Component, ComponentMode, Footer, Node, NodeKind, Price,
    Resource, ResourceKind, SubBudget,
};

pub fn budget() -> (Budget, Vec<Resource>) {
    let resources: Vec<_> = ["47", "21", "39"]
        .into_iter()
        .map(|id| Resource {
            id: id.into(),
            code: id.into(),
            name: format!("Insumo {id}"),
            unit: "UND".into(),
            kind: ResourceKind::Material,
            unified_index: Some(id.into()),
        })
        .collect();
    let budget = Budget {
        id: "budget".into(),
        name: "Presupuesto".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![
            sub_budget("infraestructura", "1"),
            sub_budget("acabados", "2"),
        ],
        prices: resources
            .iter()
            .map(|resource| Price {
                resource_id: resource.id.clone(),
                amount: "10.00".into(),
            })
            .collect(),
        analyses: vec![Analysis {
            id: "analysis".into(),
            code: None,
            own_code: String::new(),
            origin: None,
            name: "Análisis".into(),
            unit: "UND".into(),
            productivity: "1".into(),
            components: resources
                .iter()
                .map(|resource| Component {
                    id: resource.id.clone(),
                    resource_id: resource.id.clone(),
                    sub_analysis_id: None,
                    mode: ComponentMode::Quantity,
                    factor: "1".into(),
                })
                .collect(),
        }],
        footer: Footer {
            overhead_percent: "10".into(),
            profit_percent: "5".into(),
            tax_percent: "18".into(),
        },
    };
    (budget, resources)
}

fn sub_budget(id: &str, quantity: &str) -> SubBudget {
    SubBudget {
        id: id.into(),
        name: id.into(),
        nodes: vec![Node {
            id: format!("item-{id}"),
            parent_id: None,
            kind: NodeKind::Item,
            code: "01".into(),
            name: "Partida".into(),
            unit: "UND".into(),
            quantity: quantity.into(),
            analysis_id: Some("analysis".into()),
            measurements: vec![],
        }],
    }
}
