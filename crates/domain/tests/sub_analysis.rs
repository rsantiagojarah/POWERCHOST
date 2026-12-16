mod common;

use powerchost_domain::{
    calculate_budget, consolidate_resources, preview_analysis, preview_budget,
    preview_resource_usage, Component, ComponentMode,
};

fn nested() -> (powerchost_domain::Budget, Vec<powerchost_domain::Resource>) {
    let (mut budget, resources) = common::reference_budget();
    let mut child = budget.analyses[0].clone();
    child.id = "hijo".into();
    budget.analyses[0].components = vec![Component {
        id: "sp".into(),
        resource_id: String::new(),
        sub_analysis_id: Some("hijo".into()),
        mode: ComponentMode::Quantity,
        factor: "0.5".into(),
    }];
    budget.analyses.push(child);
    (budget, resources)
}

#[test]
fn calcula_subpartida_y_desagrega_recursos() {
    let (budget, resources) = nested();
    let result = calculate_budget(&budget, &resources).unwrap();
    let parent = result.analyses.iter().find(|a| a.id == "43548").unwrap();
    let child = result.analyses.iter().find(|a| a.id == "hijo").unwrap();
    // The fixture totals S/ 10.05 per child unit, rounded to S/ 5.03 at 0.5.
    assert_eq!(parent.unit_price, "5.03");
    assert_eq!(child.unit_price, "10.05");
    let resources = consolidate_resources(&budget, &result).unwrap();
    assert!(resources.iter().any(|r| r.resource_id == "peon"));
    assert!(resources.iter().all(|r| !r.resource_id.is_empty()));
}

#[test]
fn detecta_ciclos_y_propaga_pendientes() {
    let (mut budget, resources) = nested();
    budget.analyses[1].components.push(Component {
        id: "ciclo".into(),
        resource_id: String::new(),
        sub_analysis_id: Some("43548".into()),
        mode: ComponentMode::Quantity,
        factor: "1".into(),
    });
    assert!(preview_budget(&budget, &resources)
        .unwrap_err()
        .to_lowercase()
        .contains("ciclo"));
    budget.analyses[1].components.pop();
    budget.prices.clear();
    let preview = preview_budget(&budget, &resources).unwrap();
    assert!(preview
        .issues
        .iter()
        .any(|issue| issue.analysis_id == "43548"));
    assert!(calculate_budget(&budget, &resources).is_err());
    assert!(!preview_analysis(&budget, &resources, "43548")
        .unwrap()
        .issues
        .is_empty());
    assert!(
        !preview_resource_usage(&budget, &resources, "infraestructura")
            .unwrap()
            .is_empty()
    );
}

#[test]
fn subpartidas_anidadas_compartidas_cambian_con_los_insumos_y_se_consolidan() {
    let (mut budget, resources) = nested();
    let mut middle = budget.analyses[0].clone();
    middle.id = "medio".into();
    middle.components[0].factor = "2".into();
    budget.analyses[0].components[0].sub_analysis_id = Some("medio".into());
    budget.analyses.push(middle);
    let totals = calculate_budget(&budget, &resources).unwrap();
    let parent = totals.analyses.iter().find(|a| a.id == "43548").unwrap();
    assert_eq!(parent.unit_price, "10.05");
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    let worker = usage.iter().find(|u| u.resource_id == "operario").unwrap();
    assert_eq!(worker.quantity.as_deref(), Some("45.351"));
    budget
        .prices
        .iter_mut()
        .find(|p| p.resource_id == "operario")
        .unwrap()
        .amount = "40".into();
    let changed = calculate_budget(&budget, &resources).unwrap();
    assert_eq!(
        changed
            .analyses
            .iter()
            .find(|a| a.id == "43548")
            .unwrap()
            .unit_price,
        "11.18"
    );
}

#[test]
fn valida_destino_tipo_y_cantidad_pendiente() {
    let (mut budget, resources) = nested();
    budget.analyses[0].components[0].sub_analysis_id = Some("inexistente".into());
    assert!(preview_budget(&budget, &resources)
        .unwrap_err()
        .contains("No existe"));
    budget.analyses[0].components[0].sub_analysis_id = Some("hijo".into());
    budget.analyses[0].components[0].resource_id = "peon".into();
    assert!(preview_budget(&budget, &resources)
        .unwrap_err()
        .contains("solo un análisis"));
    budget.analyses[0].components[0].resource_id.clear();
    budget.analyses[0].components[0].mode = ComponentMode::Crew;
    assert!(preview_budget(&budget, &resources)
        .unwrap_err()
        .contains("cantidad fija"));
    budget.analyses[0].components[0].mode = ComponentMode::Quantity;
    budget.analyses[0].components[0].factor.clear();
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    assert_eq!(
        usage
            .iter()
            .find(|u| u.resource_id == "peon")
            .unwrap()
            .quantity,
        None
    );
    assert!(calculate_budget(&budget, &resources).is_err());
}

#[test]
fn subpartida_compartida_no_es_ciclo() {
    let (mut budget, resources) = nested();
    let mut second = budget.analyses[0].clone();
    second.id = "otro".into();
    budget.analyses[0].components.push(Component {
        id: "segundo".into(),
        resource_id: String::new(),
        sub_analysis_id: Some("otro".into()),
        mode: ComponentMode::Quantity,
        factor: "1".into(),
    });
    budget.analyses.push(second);
    assert!(calculate_budget(&budget, &resources).is_ok());
}

#[test]
fn consolida_grafo_compartido_profundo_sin_expandir_cada_camino() {
    let (mut budget, resources) = common::reference_budget();
    let leaf = budget.analyses[0].clone();
    let mut analyses = vec![leaf.clone()];
    for level in (0..30).rev() {
        for side in 0..2 {
            let id = format!("nivel-{level}-{side}");
            let children = if level == 29 {
                vec![leaf.id.clone()]
            } else {
                vec![
                    format!("nivel-{}-0", level + 1),
                    format!("nivel-{}-1", level + 1),
                ]
            };
            let mut analysis = leaf.clone();
            analysis.id = id.clone();
            analysis.components = children
                .iter()
                .enumerate()
                .map(|(index, child)| Component {
                    id: format!("{id}-{index}"),
                    resource_id: String::new(),
                    sub_analysis_id: Some(child.clone()),
                    mode: ComponentMode::Quantity,
                    factor: if level == 29 { "1" } else { "0.5" }.into(),
                })
                .collect();
            analyses.push(analysis);
        }
    }
    budget.analyses = analyses;
    for node in &mut budget.sub_budgets[0].nodes {
        if node.analysis_id.is_some() {
            node.analysis_id = Some("nivel-0-0".into());
        }
    }
    let preview = preview_budget(&budget, &resources).unwrap();
    let result = consolidate_resources(&budget, &preview.totals).unwrap();
    let operator = result
        .iter()
        .find(|row| row.resource_id == "operario")
        .unwrap();
    assert_eq!(operator.quantity.normalize().to_string(), "45.351");
    let usage = preview_resource_usage(&budget, &resources, "infraestructura").unwrap();
    assert_eq!(
        usage
            .iter()
            .find(|row| row.resource_id == "operario")
            .unwrap()
            .quantity
            .as_deref(),
        Some("45.351")
    );
}
