mod common;

use powerchost_domain::{
    calculate_budget, preview_analysis, preview_budget, validate_workspace, Budget,
    BudgetIssueKind, Component, ComponentMode, Price, Project, Resource, ResourceKind, Workspace,
};

#[test]
fn previews_the_selected_unlinked_analysis_without_marking_the_budget_pending() {
    let (mut budget, resources) = powercost_case();
    for node in &mut budget.sub_budgets[0].nodes {
        node.analysis_id = None;
    }
    let analysis_id = &budget.analyses[0].id;

    let preview = preview_analysis(&budget, &resources, analysis_id).unwrap();
    assert_eq!(preview.totals.id, *analysis_id);
    assert_eq!(preview.totals.unit_price, "241.76");
    assert_eq!(preview.totals.components.len(), 2);
    assert_eq!(preview.issues.len(), 1);
    let issue = &preview.issues[0];
    assert_eq!(issue.kind, BudgetIssueKind::Price);
    assert_eq!(issue.component_id.as_deref(), Some("aporte-equipo"));
    assert_eq!(issue.quantity.as_deref(), Some("8"));

    let budget_preview = preview_budget(&budget, &resources).unwrap();
    assert!(budget_preview.issues.is_empty());
    assert!(budget_preview.totals.analyses.is_empty());
    assert_eq!(
        calculate_budget(&budget, &resources).unwrap(),
        budget_preview.totals
    );
}

#[test]
fn selected_empty_analysis_has_its_own_issue() {
    let (mut budget, resources) = powercost_case();
    budget.analyses[0].components.clear();
    let analysis_id = &budget.analyses[0].id;

    let preview = preview_analysis(&budget, &resources, analysis_id).unwrap();
    assert_eq!(preview.totals.unit_price, "0.00");
    assert_eq!(preview.issues.len(), 1);
    assert_eq!(preview.issues[0].kind, BudgetIssueKind::EmptyAnalysis);
    assert_eq!(preview.issues[0].analysis_id, *analysis_id);
    assert!(preview_analysis(&budget, &resources, "desconocido").is_err());
}

#[test]
fn previews_the_documented_apu_with_equipment_price_pending() {
    let (mut budget, resources) = powercost_case();
    let mut unrelated = budget.analyses[0].clone();
    unrelated.id = "otro-apu".into();
    unrelated.components.truncate(1);
    budget.sub_budgets[0].nodes[1].analysis_id = Some(unrelated.id.clone());
    budget.analyses.push(unrelated);

    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.totals.analyses[0].unit_price, "241.76");
    assert_eq!(preview.totals.analyses[0].components.len(), 2);
    assert_eq!(preview.totals.nodes[0].partial, "1450.56");
    assert_eq!(preview.totals.nodes[1].partial, "10.16");
    assert_eq!(preview.totals.direct_cost, "1460.72");
    assert_eq!(preview.issues.len(), 1);
    let issue = &preview.issues[0];
    assert_eq!(issue.kind, BudgetIssueKind::Price);
    assert_eq!(issue.analysis_id, budget.analyses[0].id);
    assert_eq!(issue.component_id.as_deref(), Some("aporte-equipo"));
    assert_eq!(issue.quantity.as_deref(), Some("8"));
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("falta el precio"));

    budget.prices.push(price("compactador", "10.00"));
    let preview = preview_budget(&budget, &resources).unwrap();
    assert!(preview.issues.is_empty());
    assert_eq!(preview.totals.analyses[0].unit_price, "321.76");
    assert_eq!(
        preview.totals,
        calculate_budget(&budget, &resources).unwrap()
    );

    budget.analyses[0].productivity = "4".into();
    assert_eq!(
        preview_budget(&budget, &resources).unwrap().totals.analyses[0].unit_price,
        "88.06"
    );
    budget.prices[2].amount = "20.00".into();
    let repriced = preview_budget(&budget, &resources).unwrap();
    assert_eq!(repriced.totals.analyses[0].unit_price, "108.06");
    assert_eq!(repriced.totals.nodes[0].partial, "648.36");
}

#[test]
fn distinguishes_a_missing_factor_from_zero_and_invalid_input() {
    let (mut budget, resources) = powercost_case();
    budget.analyses[0].components[2].factor.clear();
    let workspace = Workspace {
        catalogs: Default::default(),
        folders: Vec::new(),
        projects: vec![Project {
            id: "obra".into(),
            group_number: None,
            name: "Obra".into(),
            client: String::new(),
            location: String::new(),
            folder_id: None,
            budgets: vec![budget.clone()],
            settings: None,
        }],
        resources: resources.clone(),
    };
    validate_workspace(&workspace).unwrap();
    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(
        preview
            .issues
            .iter()
            .map(|issue| issue.kind)
            .collect::<Vec<_>>(),
        [BudgetIssueKind::Factor, BudgetIssueKind::Price]
    );
    assert!(preview.issues.iter().all(|issue| issue.quantity.is_none()));
    assert!(calculate_budget(&budget, &resources)
        .unwrap_err()
        .contains("falta"));

    budget.prices.push(price("compactador", "10.00"));
    budget.analyses[0].components[2].factor = "0".into();
    let preview = preview_budget(&budget, &resources).unwrap();
    assert!(preview.issues.is_empty());
    assert_eq!(preview.totals.analyses[0].components[2].partial, "0.00");
    budget.analyses[0].components[2].factor = "0.0000001".into();
    assert!(preview_budget(&budget, &resources)
        .unwrap_err()
        .contains("6 decimales"));
}

#[test]
fn reports_only_linked_empty_analyses_and_ignores_unused_pending_inputs() {
    let (mut budget, resources) = powercost_case();
    let mut unused = budget.analyses[0].clone();
    unused.id = "sin-partidas".into();
    unused.components[0].factor.clear();
    budget.analyses[0].components.clear();
    budget.analyses.push(unused);

    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.issues.len(), 1);
    assert_eq!(preview.issues[0].kind, BudgetIssueKind::EmptyAnalysis);
    assert_eq!(preview.issues[0].component_id, None);
    assert_eq!(preview.totals.analyses.len(), 1);
    assert_eq!(
        preview.totals,
        calculate_budget(&budget, &resources).unwrap()
    );
}

#[test]
fn shared_prices_recalculate_both_analyses_with_independent_factors() {
    let (mut budget, resources) = powercost_case();
    let linked = &mut budget.analyses[0];
    linked.productivity = "4".into();
    linked.components[0].factor = "3".into();

    let mut duplicate = linked.clone();
    duplicate.id = "apu-c".into();
    duplicate.components[0].factor = "4".into();
    budget.analyses.push(duplicate);

    let nodes = &mut budget.sub_budgets[0].nodes;
    let mut third = nodes[1].clone();
    third.id = "partida-c".into();
    third.code = "03.03".into();
    third.analysis_id = Some("apu-c".into());
    nodes.push(third);

    budget.prices.push(price("compactador", "20.00"));
    let previous = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(previous.analyses[0].unit_price, "113.14");
    assert_eq!(previous.analyses[1].unit_price, "118.22");

    budget.prices[2].amount = "25.00".into();
    let updated = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(updated.nodes[0].partial, "738.84");
    assert_eq!(updated.nodes[1].partial, "123.14");
    assert_eq!(updated.nodes[4].partial, "128.22");
}

fn powercost_case() -> (Budget, Vec<Resource>) {
    let (mut budget, mut resources) = common::reference_budget();
    resources.push(Resource {
        id: "alambre".into(),
        code: "02-00018".into(),
        name: "Alambre negro N°8".into(),
        unit: "KG".into(),
        kind: ResourceKind::Material,
        unified_index: Some("02".into()),
    });
    budget.prices = vec![price("alambre", "5.08"), price("operario", "28.95")];
    budget.analyses[0].productivity = "1".into();
    budget.analyses[0].components = vec![
        component("aporte-alambre", "alambre", ComponentMode::Quantity, "2"),
        component("aporte-mo", "operario", ComponentMode::Crew, "1"),
        component("aporte-equipo", "compactador", ComponentMode::Crew, "1"),
    ];
    budget.sub_budgets[0].nodes[0].quantity = "6".into();
    budget.sub_budgets[0].nodes[1].quantity = "1".into();
    (budget, resources)
}

fn price(resource: &str, amount: &str) -> Price {
    Price {
        resource_id: resource.into(),
        amount: amount.into(),
    }
}

fn component(id: &str, resource: &str, mode: ComponentMode, factor: &str) -> Component {
    Component {
        sub_analysis_id: None,
        id: id.into(),
        resource_id: resource.into(),
        mode,
        factor: factor.into(),
    }
}
