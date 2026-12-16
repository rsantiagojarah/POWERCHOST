mod common;
use powerchost_domain::{
    calculate_budget, consolidate_resources, preview_resource_usage, Component, ComponentMode,
};

#[test]
fn consolida_metrados_validos_cuya_suma_bruta_excede_el_maximo_decimal() {
    let (mut budget, resources) = common::reference_budget();
    budget.analyses[0].components.truncate(1);
    let component = &mut budget.analyses[0].components[0];
    component.resource_id = "operario".into();
    component.mode = ComponentMode::Quantity;
    component.factor = "0.1".into();
    budget
        .prices
        .iter_mut()
        .find(|p| p.resource_id == "operario")
        .unwrap()
        .amount = "0".into();
    for node in &mut budget.sub_budgets[0].nodes {
        if node.analysis_id.is_some() {
            node.quantity = "40000000000000000000000000000".into();
        }
    }
    let totals = calculate_budget(&budget, &resources).unwrap();
    let result = consolidate_resources(&budget, &totals).unwrap();
    assert_eq!(
        result[0].quantity.normalize().to_string(),
        "8000000000000000000000000000"
    );
    let mut unrelated = budget.analyses[0].clone();
    unrelated.id = "otro".into();
    unrelated.components = vec![Component {
        id: "sub".into(),
        resource_id: String::new(),
        sub_analysis_id: Some(budget.analyses[0].id.clone()),
        mode: ComponentMode::Quantity,
        factor: "1".into(),
    }];
    budget.analyses.push(unrelated);
    let totals = calculate_budget(&budget, &resources).unwrap();
    let result = consolidate_resources(&budget, &totals).unwrap();
    assert_eq!(
        result[0].quantity.normalize().to_string(),
        "8000000000000000000000000000"
    );
    assert!(result[0].rounded_amount.is_none());
}

#[test]
fn consolida_escala_intermedia_grande_que_vuelve_a_uno() {
    let (mut budget, resources) = common::reference_budget();
    let mut leaf = budget.analyses[0].clone();
    leaf.components.truncate(1);
    leaf.components[0].resource_id = "operario".into();
    leaf.components[0].mode = ComponentMode::Quantity;
    leaf.components[0].factor = "1".into();
    budget
        .prices
        .iter_mut()
        .find(|p| p.resource_id == "operario")
        .unwrap()
        .amount = "0".into();
    let mut analyses = vec![leaf.clone()];
    let mut target = leaf.id.clone();
    for index in (0..58).rev() {
        let mut parent = leaf.clone();
        parent.id = format!("cadena-{index}");
        parent.components = vec![Component {
            id: format!("enlace-{index}"),
            resource_id: String::new(),
            sub_analysis_id: Some(target),
            mode: ComponentMode::Quantity,
            factor: if index < 29 { "10" } else { "0.1" }.into(),
        }];
        target = parent.id.clone();
        analyses.push(parent);
    }
    budget.analyses = analyses;
    let mut index = 0;
    for node in &mut budget.sub_budgets[0].nodes {
        if node.analysis_id.is_some() {
            node.analysis_id = Some(target.clone());
            node.quantity = if index == 0 { "1" } else { "0" }.into();
            index += 1;
        }
    }
    let totals = calculate_budget(&budget, &resources).unwrap();
    let result = consolidate_resources(&budget, &totals).unwrap();
    assert_eq!(result[0].quantity.normalize().to_string(), "1");
}

#[test]
fn vista_de_insumos_redondea_importe_grande_con_medio_centavo() {
    let (mut budget, resources) = common::reference_budget();
    let mut child = budget.analyses[0].clone();
    child.id = "hijo".into();
    child.components.truncate(1);
    child.components[0].resource_id = "operario".into();
    child.components[0].mode = ComponentMode::Quantity;
    child.components[0].factor = "1".into();
    budget.analyses[0].components = vec![Component {
        id: "sp".into(),
        resource_id: String::new(),
        sub_analysis_id: Some("hijo".into()),
        mode: ComponentMode::Quantity,
        factor: "1".into(),
    }];
    budget.analyses.push(child);
    budget
        .prices
        .iter_mut()
        .find(|p| p.resource_id == "operario")
        .unwrap()
        .amount = "0.01".into();
    let mut index = 0;
    for node in &mut budget.sub_budgets[0].nodes {
        if node.analysis_id.is_some() {
            node.quantity = if index == 0 {
                "10000000000000000000000000000"
            } else {
                "0.5"
            }
            .into();
            index += 1;
        }
    }
    let rows = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    assert_eq!(
        rows[0].partial.as_deref(),
        Some("100000000000000000000000000.01")
    );
}
