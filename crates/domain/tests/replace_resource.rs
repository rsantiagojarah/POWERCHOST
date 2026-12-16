mod common;

use powerchost_domain::{
    preview_budget, replace_resource, AnalysisOrigin, Budget, BudgetIssueKind, BudgetStatus,
    Component, ComponentMode, Price, Resource, ResourceKind,
};

fn fixture() -> (Budget, Vec<Resource>) {
    let (mut budget, mut resources) = common::reference_budget();
    for (id, unit, kind) in [
        ("alambre", "KG", ResourceKind::Material),
        ("acero", "M", ResourceKind::Material),
        ("clavos", "KG", ResourceKind::Material),
        ("agua", "M3", ResourceKind::Material),
        ("arena", "M3", ResourceKind::Material),
        ("oficial", " hh ", ResourceKind::Labor),
        ("jornal", "DIA", ResourceKind::Labor),
    ] {
        resources.push(Resource {
            id: id.into(),
            code: id.into(),
            name: id.into(),
            unit: unit.into(),
            kind,
            unified_index: None,
        });
    }
    budget.prices.extend(
        [
            ("alambre", "5.08"),
            ("acero", "25.00"),
            ("arena", "50.00"),
            ("oficial", "22.68"),
        ]
        .map(|(id, amount)| Price {
            resource_id: id.into(),
            amount: amount.into(),
        }),
    );
    let analysis = &mut budget.analyses[0];
    analysis.code = Some(44529);
    analysis.own_code = "MATERIAL".into();
    analysis.origin = Some(AnalysisOrigin {
        project_id: "origen".into(),
        analysis_id: "anterior".into(),
    });
    analysis.productivity = "4".into();
    analysis.components = vec![
        component("aporte-1", "alambre", ComponentMode::Quantity, "3"),
        component("aporte-2", "operario", ComponentMode::Crew, "1.000"),
        component("aporte-3", "compactador", ComponentMode::Crew, "1"),
    ];
    budget.sub_budgets[0].nodes[0].quantity = "6".into();
    budget.sub_budgets[0].nodes[1].quantity = "1".into();
    (budget, resources)
}

fn component(id: &str, resource_id: &str, mode: ComponentMode, factor: &str) -> Component {
    Component {
        sub_analysis_id: None,
        id: id.into(),
        resource_id: resource_id.into(),
        mode,
        factor: factor.into(),
    }
}

#[test]
fn converts_material_across_subbudgets_once_and_updates_an_unlinked_analysis() {
    let (mut budget, resources) = fixture();
    let mut other_subbudget = budget.sub_budgets[0].clone();
    other_subbudget.id = "otro-subpresupuesto".into();
    for node in &mut other_subbudget.nodes {
        node.id = format!("otra-{}", node.id);
        node.parent_id = node.parent_id.as_ref().map(|id| format!("otra-{id}"));
    }
    budget.sub_budgets.push(other_subbudget);

    let mut unlinked = budget.analyses[0].clone();
    unlinked.id = "sin-partidas".into();
    unlinked.components[0].factor = "4".into();
    let mut unaffected = unlinked.clone();
    unaffected.id = "independiente".into();
    unaffected.components.remove(0);
    budget.analyses.extend([unlinked, unaffected.clone()]);
    let saved = budget.clone();

    assert_eq!(
        preview_budget(&budget, &resources).unwrap().totals.nodes[0].unit_price,
        "123.14"
    );
    budget.analyses = replace_resource(&budget, &resources, "alambre", "acero", "2").unwrap();

    assert_eq!(budget.analyses[0].components[0].id, "aporte-1");
    assert_eq!(budget.analyses[0].components[0].resource_id, "acero");
    assert_eq!(budget.analyses[0].components[0].factor, "6");
    assert_eq!(budget.analyses[1].components[0].factor, "8");
    assert_eq!(budget.analyses[2], unaffected);
    assert_eq!(budget.analyses[0].code, Some(44529));
    assert_eq!(budget.analyses[0].own_code, "MATERIAL");
    assert_eq!(budget.analyses[0].origin, saved.analyses[0].origin);
    assert_eq!(budget.sub_budgets, saved.sub_budgets);
    assert_eq!(budget.prices, saved.prices);

    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.totals.analyses[0].components[0].partial, "150.00");
    assert_eq!(preview.totals.nodes[0].unit_price, "257.90");
    assert_eq!(preview.totals.nodes[0].partial, "1547.40");
    assert_eq!(preview.totals.nodes[4].partial, "1547.40");
}

#[test]
fn converts_same_unit_and_reuses_the_destination_row_after_adding_the_scaled_source() {
    let (mut budget, resources) = fixture();
    let analysis = &mut budget.analyses[0];
    analysis.components[0].factor = "0.040".into();
    analysis.components.insert(
        0,
        component("clavos", "clavos", ComponentMode::Quantity, "0.020"),
    );
    let analysis = &replace_resource(&budget, &resources, "clavos", "alambre", "2").unwrap()[0];
    assert_eq!(analysis.components.len(), 3);
    assert_eq!(analysis.components[0].id, "aporte-1");
    assert_eq!(analysis.components[0].factor, "0.08");
    assert_eq!(analysis.components[1].id, "aporte-2");
}

#[test]
fn merges_existing_fixed_destination_using_its_price_and_position() {
    let (mut budget, resources) = fixture();
    budget.analyses[0].components = vec![
        component("arena", "arena", ComponentMode::Quantity, "0.056"),
        component("agua", "agua", ComponentMode::Quantity, "0.009"),
        component("operario", "operario", ComponentMode::Crew, "0"),
    ];
    budget.analyses = replace_resource(&budget, &resources, "agua", "arena", "1").unwrap();
    assert_eq!(budget.analyses[0].components[0].id, "arena");
    assert_eq!(budget.analyses[0].components[0].factor, "0.065");
    assert_eq!(budget.analyses[0].components[1].resource_id, "operario");
    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.totals.analyses[0].components[0].partial, "3.25");
}

#[test]
fn crew_keeps_quantity_and_recalculates_items_that_depend_on_labor_cost() {
    let (mut budget, resources) = fixture();
    budget.analyses[0].components.push(component(
        "herramientas",
        "herramientas",
        ComponentMode::PercentLabor,
        "5",
    ));
    budget.analyses = replace_resource(&budget, &resources, "operario", "oficial", "2").unwrap();
    assert_eq!(budget.analyses[0].components[1].factor, "1.000");
    let preview = preview_budget(&budget, &resources).unwrap();
    let contributions = &preview.totals.analyses[0].components;
    assert_eq!(contributions[1].quantity, "2");
    assert_eq!(contributions[1].unit_price, "22.68");
    assert_eq!(contributions[1].partial, "45.36");
    assert_eq!(contributions[3].partial, "2.27");
}

#[test]
fn keeps_pending_quantity_and_price_when_the_destination_is_absent() {
    let (mut budget, resources) = fixture();
    budget.analyses[0].components[0].factor.clear();
    budget.analyses = replace_resource(&budget, &resources, "alambre", "clavos", "2").unwrap();
    assert_eq!(budget.analyses[0].components[0].resource_id, "clavos");
    assert_eq!(budget.analyses[0].components[0].factor, "");
    let preview = preview_budget(&budget, &resources).unwrap();
    assert_eq!(preview.issues[0].kind, BudgetIssueKind::Factor);
    assert_eq!(preview.issues[1].kind, BudgetIssueKind::Price);
}

#[test]
fn rounds_persistable_quantities_and_reports_out_of_range() {
    let (mut budget, resources) = fixture();
    budget.analyses[0].components[0].factor = "0.000001".into();
    let result = replace_resource(&budget, &resources, "alambre", "acero", "0.5").unwrap();
    assert_eq!(result[0].components[0].factor, "0.000001");
    budget.analyses = result;
    assert!(preview_budget(&budget, &resources).is_ok());

    budget.analyses[0].components[0].factor = "79228162514264337593543950335".into();
    let error = replace_resource(&budget, &resources, "acero", "alambre", "2").unwrap_err();
    assert!(error.contains("fuera de rango"));
    assert!(error.contains("44529"));
}

#[test]
fn rejects_incompatible_occurrences_with_the_analysis_identifier() {
    let (mut budget, resources) = fixture();
    let mut incompatible = budget.analyses[0].clone();
    incompatible.id = "incompatible".into();
    incompatible.code = Some(44530);
    incompatible.components[0].mode = ComponentMode::PercentLabor;
    budget.analyses.push(incompatible);
    let error = replace_resource(&budget, &resources, "alambre", "acero", "2").unwrap_err();
    assert!(error.contains("44530"));
    assert_eq!(budget.analyses[0].components[0].resource_id, "alambre");

    let analysis = &mut budget.analyses[0];
    analysis
        .components
        .push(component("acero-1", "acero", ComponentMode::Quantity, ""));
    let error = replace_resource(&budget, &resources, "alambre", "acero", "1").unwrap_err();
    assert!(error.contains("44529"));
    assert!(error.contains("pendiente"));
    budget.analyses[0]
        .components
        .push(component("acero-2", "acero", ComponentMode::Quantity, "2"));
    let error = replace_resource(&budget, &resources, "alambre", "acero", "1").unwrap_err();
    assert!(error.contains("varias filas"));
}

#[test]
fn rejects_invalid_replacements() {
    let (mut budget, resources) = fixture();
    for (source, target, factor, reason) in [
        ("alambre", "alambre", "1", "distintos"),
        ("alambre", "inexistente", "1", "destino"),
        ("inexistente", "acero", "1", "origen"),
        ("agua", "acero", "1", "usos"),
        ("alambre", "acero", "0", "mayor que cero"),
        ("alambre", "acero", "-2", "Factor"),
        ("alambre", "acero", "1.0000001", "decimales"),
        ("operario", "jornal", "1", "unidad"),
    ] {
        let error = replace_resource(&budget, &resources, source, target, factor).unwrap_err();
        assert!(error.contains(reason), "{error}");
    }
    budget.status = BudgetStatus::Closed;
    let error = replace_resource(&budget, &resources, "alambre", "acero", "1").unwrap_err();
    assert!(error.contains("cerrada"));
}
