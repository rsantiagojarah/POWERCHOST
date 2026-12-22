#[path = "../../../../domain/tests/common/mod.rs"]
mod fixture;

use calamine::{open_workbook, Data, Range, Reader, Xlsx};
use powerchost_domain::{
    apply_footer_scope, calculate_budget, resolved_footer, Budget, ComponentMode, FooterBreakdown,
    FooterBreakdownKind, FooterBreakdownRow, FooterLineKind, FooterScope, Project, ProjectCatalogs,
};

use super::{footer::scoped_totals, Context};
use crate::{export_print, PrintSelection};

#[test]
fn summary_only_sub_budget_words_use_the_direct_cost() {
    let (mut budget, resources) = fixture::reference_budget();
    let mut second = budget.sub_budgets[0].clone();
    second.id = "otros".into();
    second.nodes.clear();
    budget.sub_budgets.push(second);
    apply_footer_scope(&mut budget.footer, FooterScope::SummaryOnly, &[]);
    let totals = calculate_budget(&budget, &resources).unwrap();
    let work = project();
    let ctx = Context {
        project: &work,
        budget: &budget,
        totals: &totals,
        resources: &resources,
        catalogs: &ProjectCatalogs::default(),
    };
    assert_ne!(totals.total, totals.direct_cost);
    let calculated = scoped_totals(&ctx, 0).unwrap();
    assert_eq!(calculated.total, totals.direct_cost);
    assert_eq!(calculated.footer_lines.len(), 1);
    assert_eq!(scoped_totals(&ctx, 1).unwrap().total, "0.00");
}

fn project() -> Project {
    Project {
        id: "obra".into(),
        name: "Obra de prueba".into(),
        client: String::new(),
        location: String::new(),
        folder_id: None,
        group_number: None,
        budgets: vec![],
        settings: None,
    }
}

#[test]
fn expense_export_reconciles_detail_and_final_totals() {
    let (mut budget, resources) = fixture::reference_budget();
    budget.sub_budgets[0].nodes.truncate(1);
    budget.sub_budgets[0].nodes[0].parent_id = None;
    budget.sub_budgets[0].nodes[0].quantity = "100".into();
    let components = &mut budget.analyses[0].components;
    components.retain(|c| c.resource_id == "capataz");
    components[0].mode = ComponentMode::Quantity;
    components[0].factor = "1".into();
    budget.prices[0].amount = "1000".into();
    add_expense_groups(&mut budget);
    let folder = tempfile::tempdir().unwrap();
    let selection = PrintSelection {
        expenses: true,
        ..Default::default()
    };
    assert_eq!(
        export_print(
            &project(),
            &budget,
            &resources,
            &ProjectCatalogs::default(),
            &[],
            &selection,
            folder.path()
        )
        .unwrap(),
        1
    );
    let path = folder
        .path()
        .join("06 Desagregado de Gastos Generales.xlsx");
    let mut book: Xlsx<_> = open_workbook(path).unwrap();
    let range = book.worksheet_range("SP0").unwrap();
    amount(&range, "FIJOS", 2_000.0);
    amount(&range, "VARIABLES", 8_000.0);
    amount(&range, "TOTAL COSTO DIRECTO", 100_000.0);
    amount(&range, "TOTAL COSTOS INDIRECTOS", 38_060.0);
    amount(&range, "MONTO TOTAL PRESUPUESTO", 138_060.0);
}

#[test]
fn listings_consolidate_equal_insumos_only_inside_their_scope() {
    let (mut budget, resources) = fixture::reference_budget();
    budget.sub_budgets[0].nodes.truncate(1);
    budget.sub_budgets[0].nodes[0].parent_id = None;
    budget.sub_budgets[0].nodes[0].quantity = "100".into();
    let components = &mut budget.analyses[0].components;
    components.retain(|c| c.resource_id == "capataz");
    components[0].mode = ComponentMode::Quantity;
    components[0].factor = "1".into();
    budget.prices[0].amount = "1000".into();
    let mut second = budget.sub_budgets[0].clone();
    second.id = "otros".into();
    second.name = "Otros".into();
    second.nodes[0].id = "otro-puente".into();
    second.nodes[0].quantity = "10".into();
    budget.sub_budgets.push(second);
    let folder = tempfile::tempdir().unwrap();
    let selection = PrintSelection {
        total_supplies: true,
        supplies: budget
            .sub_budgets
            .iter()
            .map(|sub| sub.id.clone())
            .collect(),
        ..Default::default()
    };
    assert_eq!(
        export_print(
            &project(),
            &budget,
            &resources,
            &ProjectCatalogs::default(),
            &[],
            &selection,
            folder.path()
        )
        .unwrap(),
        3
    );
    for (file, sheet, count) in [
        ("05 Listado Total de Insumos.xlsx", "SP0", 110.0),
        (
            "05.01 Listado de Insumos Infraestructura.xlsx",
            "SP1",
            100.0,
        ),
        ("05.02 Listado de Insumos Otros.xlsx", "SP2", 10.0),
    ] {
        let mut book: Xlsx<_> = open_workbook(folder.path().join(file)).unwrap();
        let range = book.worksheet_range(sheet).unwrap();
        let mut rows = range
            .cells()
            .filter(|(_, _, cell)| **cell == Data::String("Capataz".into()));
        let (row, _, _) = rows.next().unwrap();
        assert!(rows.next().is_none());
        assert_eq!(range[(row - 1, 2)], Data::String("Mano de Obra".into()));
        assert_eq!(range[(row + 1, 7)], Data::Float(count * 1_000.0));
        assert!(!range.cells().any(|(_, _, cell)| {
            matches!(cell, Data::String(s) if s == "Materiales" || s == "Equipos")
        }));
        assert_eq!(range[(row, 5)], Data::Float(count));
        assert_eq!(range[(row, 7)], Data::Float(count * 1_000.0));
    }
}

fn amount(range: &Range<Data>, title: &str, expected: f64) {
    let (row, _, _) = range
        .cells()
        .find(|(_, _, cell)| **cell == Data::String(title.into()))
        .unwrap();
    assert_eq!(range[(row, 11)], Data::Float(expected), "{title}");
}

fn add_expense_groups(budget: &mut Budget) {
    budget.footer = resolved_footer(budget);
    let gg = budget
        .footer
        .lines
        .iter_mut()
        .find(|line| line.variable == "GG")
        .unwrap();
    gg.kind = FooterLineKind::Breakdown;
    gg.formula.clear();
    gg.breakdown = Some(FooterBreakdown {
        rows: vec![
            entry("f", "FIJOS", FooterBreakdownKind::Title, ""),
            entry(
                "f1",
                "Administración",
                FooterBreakdownKind::Resource,
                "2000",
            ),
            entry("v", "VARIABLES", FooterBreakdownKind::Title, ""),
            entry("v1", "Residente", FooterBreakdownKind::Resource, "8000"),
        ],
    });
}

fn entry(id: &str, name: &str, kind: FooterBreakdownKind, price: &str) -> FooterBreakdownRow {
    FooterBreakdownRow {
        id: id.into(),
        kind,
        code: String::new(),
        description: name.into(),
        unit: "Glb".into(),
        people: String::new(),
        time: String::new(),
        participation: String::new(),
        quantity: "1".into(),
        price: price.into(),
        resource_id: None,
        analysis_id: None,
    }
}
