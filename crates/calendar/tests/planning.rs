use powerchost_calendar::{planning_report, PlanningOptions};
use powerchost_domain::{
    calculate_budget, Analysis, Budget, BudgetStatus, BudgetTotals, Component, ComponentMode,
    Footer, Node, NodeKind, NodeTotals, Price, Resource, ResourceKind, SubBudget,
};
use powerchost_programming::{Schedule, ScheduledTask, WorkDay};

fn value_case() -> (Budget, BudgetTotals, Schedule) {
    let budget = Budget {
        id: "budget".into(),
        name: "Obra".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![SubBudget {
            id: "sub".into(),
            name: "Obras provisionales".into(),
            nodes: vec![Node {
                id: "item".into(),
                parent_id: None,
                kind: NodeKind::Item,
                code: "01".into(),
                name: "Cartel".into(),
                unit: "und".into(),
                quantity: "1".into(),
                analysis_id: None,
                measurements: vec![],
            }],
        }],
        prices: vec![],
        analyses: vec![],
        footer: Footer::classic("0", "0", "0"),
    };
    let totals = BudgetTotals {
        nodes: vec![NodeTotals {
            id: "item".into(),
            quantity: "1".into(),
            unit_price: "32129.56".into(),
            partial: "32129.56".into(),
        }],
        analyses: vec![],
        direct_cost: "32129.56".into(),
        overhead: "0.00".into(),
        profit: "0.00".into(),
        subtotal: "32129.56".into(),
        tax: "0.00".into(),
        total: "32129.56".into(),
        footer_lines: vec![],
        footer_error: None,
    };
    let schedule = Schedule {
        budget_id: "budget".into(),
        tasks: vec![ScheduledTask {
            node_id: "item".into(),
            start: "2026-01-01".into(),
            finish: "2026-03-11".into(),
            duration_minutes: 53,
            days: [("2026-01-02", 25), ("2026-02-02", 26), ("2026-03-02", 2)]
                .into_iter()
                .map(|(date, minutes)| WorkDay {
                    date: date.into(),
                    minutes,
                })
                .collect(),
        }],
    };
    (budget, totals, schedule)
}

fn resource_case() -> (Budget, BudgetTotals, Schedule, Vec<Resource>) {
    let (mut budget, _, schedule) = value_case();
    budget.sub_budgets[0].nodes[0].quantity = "3".into();
    budget.sub_budgets[0].nodes[0].analysis_id = Some("root".into());
    let component = |id: &str, resource: &str, child: Option<&str>, factor: &str| Component {
        id: id.into(),
        resource_id: resource.into(),
        sub_analysis_id: child.map(str::to_string),
        mode: ComponentMode::Quantity,
        factor: factor.into(),
    };
    let analysis = |id: &str, components| Analysis {
        id: id.into(),
        code: None,
        own_code: String::new(),
        origin: None,
        name: id.into(),
        unit: "und".into(),
        productivity: "1".into(),
        components,
    };
    budget.analyses = vec![
        analysis(
            "root",
            vec![
                component("nested", "", Some("child"), "2"),
                component("direct", "labor", None, "0.5"),
            ],
        ),
        analysis(
            "child",
            vec![
                component("labor-part", "labor", None, "1.25"),
                component("material-part", "material", None, "0.5"),
            ],
        ),
    ];
    let resources = vec![
        Resource {
            id: "labor".into(),
            code: "MO01".into(),
            name: "Operario".into(),
            unit: "hh".into(),
            kind: ResourceKind::Labor,
            unified_index: None,
        },
        Resource {
            id: "material".into(),
            code: "MT01".into(),
            name: "Acero".into(),
            unit: "kg".into(),
            kind: ResourceKind::Material,
            unified_index: None,
        },
    ];
    budget.prices = resources
        .iter()
        .map(|resource| Price {
            resource_id: resource.id.clone(),
            amount: "2.00".into(),
        })
        .collect();
    let totals = calculate_budget(&budget, &resources).unwrap();
    (budget, totals, schedule, resources)
}

#[test]
fn despliega_subanalisis_y_concilia_horas_costos_y_cantidades() {
    let (budget, totals, schedule, resources) = resource_case();
    let options = PlanningOptions::default();
    let report = |kind, options: &PlanningOptions| {
        planning_report(
            &budget, &resources, &totals, &schedule, "", "", options, kind,
        )
        .unwrap()
    };
    let hh = report("hh", &options);
    let item = hh.rows.iter().find(|row| row.kind == "item").unwrap();
    assert_eq!(&item.cells[3..6], ["3", "3", "9"]);
    assert_eq!(hh.cumulative.last().unwrap(), "9");
    let resources = report("resources", &options);
    assert_eq!(
        resources.rows.last().unwrap().cells.last().unwrap(),
        &totals.direct_cost
    );
    let quantity = report(
        "quantities",
        &PlanningOptions {
            material: false,
            ..options.clone()
        },
    );
    let selected = quantity
        .rows
        .iter()
        .filter(|row| row.kind == "resource")
        .collect::<Vec<_>>();
    assert_eq!(selected.len(), 1);
    assert_eq!(selected[0].cells.last().unwrap(), "9");
    let mixed = report("mixed", &options);
    let item = mixed.rows.iter().find(|row| row.kind == "item").unwrap();
    let children = mixed
        .rows
        .iter()
        .filter(|row| row.kind == "resource")
        .collect::<Vec<_>>();
    assert_eq!(children.len(), 2);
    assert!(children.iter().all(|row| row.depth == item.depth + 1));
    assert!(children
        .iter()
        .any(|row| row.cells[0] == "MT01" && row.cells.last().unwrap() == "3"));
}

#[test]
fn valoriza_70_dias_sin_perder_centimos() {
    let (budget, totals, schedule) = value_case();
    let report = planning_report(
        &budget,
        &[],
        &totals,
        &schedule,
        "",
        "",
        &PlanningOptions::default(),
        "value",
    )
    .unwrap();
    assert_eq!(
        report.periods.iter().map(|p| p.days).collect::<Vec<_>>(),
        [30, 30, 10]
    );
    let row = report.rows.iter().find(|row| row.kind == "item").unwrap();
    assert_eq!(
        &row.cells[row.cells.len() - 4..],
        ["15155.45", "15761.67", "1212.44", "32129.56"]
    );
    assert_eq!(report.cumulative, ["15155.45", "30917.12", "32129.56"]);
    assert_eq!(report.percent.last().map(String::as_str), Some("100.00"));
    let period = report
        .rows
        .iter()
        .find(|row| row.cells[1] == "Avance del período (%)")
        .unwrap();
    assert_eq!(&period.cells[6..], ["47.17", "49.06", "3.77", "100.00"]);
}

#[path = "planning/periods.rs"]
mod periods;

#[path = "planning/structure.rs"]
mod structure;

#[path = "planning/resources.rs"]
mod resources;
