use super::*;

#[test]
fn conserva_columnas_economicas_y_agrupa_insumos_por_tipo() {
    let (mut budget, _, schedule, mut resources) = resource_case();
    resources.push(Resource {
        id: "tools".into(),
        code: "EQ01".into(),
        name: "Herramientas".into(),
        unit: "%mo".into(),
        kind: ResourceKind::Equipment,
        unified_index: None,
    });
    budget.analyses[0].components.push(Component {
        id: "tool-share".into(),
        resource_id: "tools".into(),
        sub_analysis_id: None,
        mode: ComponentMode::PercentLabor,
        factor: "25".into(),
    });
    // El precio de catálogo ajeno al aporte porcentual jamás se utiliza como su precio unitario.
    budget.prices.push(Price {
        resource_id: "tools".into(),
        amount: "50.00".into(),
    });
    budget.prices[1].amount = "4.25".into();
    let totals = calculate_budget(&budget, &resources).unwrap();
    let report = |kind, options: &PlanningOptions| {
        planning_report(
            &budget, &resources, &totals, &schedule, "", "", options, kind,
        )
        .unwrap()
    };
    let opts = PlanningOptions::default();
    for kind in ["resources", "quantities", "mixed"] {
        let result = report(kind, &opts);
        assert_eq!(
            &result.columns[..6],
            [
                "Código",
                "Descripción",
                "Unidad",
                "Cantidad",
                "Precio",
                "Parcial"
            ]
        );
        assert!(result
            .rows
            .iter()
            .all(|row| row.cells.len() == result.columns.len()));
        if kind != "mixed" {
            let groups = result
                .rows
                .iter()
                .filter(|row| row.kind == "title")
                .map(|row| row.cells[1].as_str())
                .collect::<Vec<_>>();
            assert_eq!(groups, ["Mano de Obra", "Materiales", "Equipo"]);
        }
        if kind == "quantities" {
            assert!(result.excel_footer.is_empty());
        } else {
            let pt = result
                .excel_footer
                .iter()
                .find(|row| row.variable == "PT")
                .unwrap();
            assert_eq!(pt.cells.last().unwrap(), &totals.total);
            assert_eq!(pt.cells.len(), result.columns.len());
        }
        let steel = result
            .rows
            .iter()
            .find(|row| row.cells[0] == "MT01")
            .unwrap();
        assert_eq!(&steel.cells[3..6], ["3", "4.25", "12.78"]);
        if kind == "mixed" {
            assert_eq!(steel.valued, ["6.03", "6.27", "0.48"]);
            assert_eq!(steel.cells.last().unwrap(), "3");
        }
        let tools = result
            .rows
            .iter()
            .find(|row| row.cells[0] == "EQ01")
            .unwrap();
        assert_eq!(&tools.cells[3..6], ["", "", "0.75"]);
        assert_eq!(
            tools.cells.last().unwrap(),
            if kind == "resources" { "0.75" } else { "" }
        );
    }
    let filtered = report(
        "hh",
        &PlanningOptions {
            labor: false,
            ..opts
        },
    );
    assert!(filtered.percent.is_empty());
    assert_eq!(filtered.cumulative.last().map(String::as_str), Some("0"));
    assert_eq!(
        filtered
            .rows
            .iter()
            .find(|row| row.kind == "item")
            .unwrap()
            .cells[5],
        "0"
    );
}
