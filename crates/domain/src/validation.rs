use std::collections::{HashMap, HashSet};

use rust_decimal::Decimal;

use crate::decimal::{add, parse, percent, positive, MONEY_SCALE, QUANTITY_SCALE};
use crate::hierarchy::{hierarchy, index_by_id, node_hierarchy, Hierarchy};
use crate::{
    Analysis, Budget, BudgetStatus, ComponentMode, MeasurementKind, Node, NodeKind, Resource,
    Workspace,
};

#[derive(Clone, Copy)]
pub(crate) enum BudgetValidation {
    AllowPendingInDraft,
    RequireComplete,
}

pub(crate) struct BudgetInputs<'a> {
    pub prices: HashMap<&'a str, Decimal>,
    pub workday: Decimal,
    #[allow(dead_code)]
    pub overhead_rate: Decimal,
    #[allow(dead_code)]
    pub profit_rate: Decimal,
    #[allow(dead_code)]
    pub tax_rate: Decimal,
    pub layouts: Vec<Hierarchy>,
}

pub fn validate_workspace(workspace: &Workspace) -> Result<(), String> {
    let resources = index_by_id(&workspace.resources, |resource| &resource.id, "Insumos")?;
    let folders = index_by_id(&workspace.folders, |folder| &folder.id, "Carpetas")?;
    hierarchy(
        &workspace.folders,
        &folders,
        |folder| folder.parent_id.as_deref(),
        "Carpetas",
    )?;
    index_by_id(&workspace.projects, |project| &project.id, "Obras")?;
    crate::project_settings::validate(workspace)?;

    let budgets: Vec<_> = workspace
        .projects
        .iter()
        .flat_map(|project| &project.budgets)
        .collect();
    index_by_id(&budgets, |budget| &budget.id, "Presupuestos")?;
    for project in &workspace.projects {
        if let Some(folder) = &project.folder_id {
            if !folders.contains_key(folder.as_str()) {
                return Err(format!(
                    "Obra «{}»: no existe la carpeta «{folder}».",
                    project.name
                ));
            }
        }
        for budget in &project.budgets {
            validate_budget(budget, &resources, BudgetValidation::AllowPendingInDraft)?;
        }
    }
    Ok(())
}

pub(crate) fn validate_budget<'a>(
    budget: &'a Budget,
    resources: &HashMap<&str, usize>,
    validation: BudgetValidation,
) -> Result<BudgetInputs<'a>, String> {
    index_by_id(
        &budget.sub_budgets,
        |sub_budget| &sub_budget.id,
        "Subpresupuestos",
    )?;
    let analysis_index = index_by_id(&budget.analyses, |analysis| &analysis.id, "Análisis")?;
    crate::analysis_graph::order(&budget.analyses)?;
    let allow_pending = matches!(validation, BudgetValidation::AllowPendingInDraft)
        && budget.status == BudgetStatus::Draft;
    let mut node_ids = HashSet::new();
    let mut layouts = Vec::with_capacity(budget.sub_budgets.len());
    for sub_budget in &budget.sub_budgets {
        layouts.push(node_hierarchy(&sub_budget.nodes)?);
        for node in &sub_budget.nodes {
            if !node_ids.insert(node.id.as_str()) {
                return Err(format!(
                    "Partidas: el identificador «{}» está duplicado.",
                    node.id
                ));
            }
            validate_node(node, &analysis_index, &budget.analyses, allow_pending)?;
        }
    }

    let tax_rate = budget_tax_rate(budget)?;
    let prices = resource_prices(budget, tax_rate)?;
    for price in &budget.prices {
        resource_exists(resources, &price.resource_id, "Precios")?;
    }
    for analysis in &budget.analyses {
        validate_analysis(analysis, resources)?;
    }
    Ok(BudgetInputs {
        prices,
        workday: positive(&budget.workday_hours, "Jornada")?,
        overhead_rate: parse(
            &budget.footer.overhead_percent,
            QUANTITY_SCALE,
            "Gastos generales",
        )?,
        profit_rate: parse(&budget.footer.profit_percent, QUANTITY_SCALE, "Utilidad")?,
        tax_rate,
        layouts,
    })
}

/// Precios de catálogo con el IGV incluido cuando la revisión es por administración directa.
pub fn effective_resource_prices(budget: &Budget) -> Result<HashMap<&str, Decimal>, String> {
    resource_prices(budget, budget_tax_rate(budget)?)
}

fn budget_tax_rate(budget: &Budget) -> Result<Decimal, String> {
    parse(&budget.footer.tax_percent, QUANTITY_SCALE, "Impuesto")
}

fn resource_prices(budget: &Budget, tax_rate: Decimal) -> Result<HashMap<&str, Decimal>, String> {
    index_by_id(&budget.prices, |price| &price.resource_id, "Precios")?;
    budget
        .prices
        .iter()
        .map(|price| {
            let field = format!("Precio del insumo «{}»", price.resource_id);
            let base = parse(&price.amount, MONEY_SCALE, &field)?;
            let amount = if budget.direct_administration && !tax_rate.is_zero() {
                add(base, percent(base, tax_rate, &field)?, &field)?
            } else {
                base
            };
            Ok((price.resource_id.as_str(), amount))
        })
        .collect()
}

fn validate_analysis(analysis: &Analysis, resources: &HashMap<&str, usize>) -> Result<(), String> {
    let label = format!("APU «{}»", analysis.name);
    let field = format!("{label}, rendimiento");
    let productivity = parse(&analysis.productivity, QUANTITY_SCALE, &field)?;
    index_by_id(&analysis.components, |component| &component.id, &label)?;
    for component in &analysis.components {
        if component.sub_analysis_id.is_none() {
            resource_exists(resources, &component.resource_id, &label)?;
        }
        if !component.factor.is_empty() {
            let field = format!("{label}, factor del componente «{}»", component.id);
            parse(&component.factor, QUANTITY_SCALE, &field)?;
        }
        if component.mode == ComponentMode::Crew && productivity.is_zero() {
            return Err(format!(
                "{label}: el rendimiento debe ser mayor que cero al usar cuadrillas."
            ));
        }
    }
    Ok(())
}

fn validate_node(
    node: &Node,
    analysis_index: &HashMap<&str, usize>,
    analyses: &[Analysis],
    allow_pending: bool,
) -> Result<(), String> {
    let label = format!("Partida «{}»", node.code);
    if node.has_pending_quantity() && !allow_pending {
        return Err(format!("{label}: completa el metrado directo."));
    }
    if !node.quantity.is_empty() || node.kind == NodeKind::Title {
        parse(
            &node.quantity,
            QUANTITY_SCALE,
            &format!("{label}, metrado directo"),
        )?;
    }
    if node.kind == NodeKind::Title {
        if node.analysis_id.is_some() || !node.measurements.is_empty() {
            return Err(format!(
                "Título «{}»: los análisis y metrados pertenecen a las partidas.",
                node.code
            ));
        }
        return Ok(());
    }
    if let Some(id) = &node.analysis_id {
        let position = analysis_index
            .get(id.as_str())
            .ok_or_else(|| format!("{label}: no existe el análisis «{id}»."))?;
        let node_unit = node.unit.trim();
        let analysis_unit = analyses[*position].unit.trim();
        let pending_is_valid = allow_pending && !node_unit.is_empty() && !analysis_unit.is_empty();
        if !node_unit.eq_ignore_ascii_case(analysis_unit) && !pending_is_valid {
            return Err(format!(
                "{label}: la unidad debe coincidir con la del análisis vinculado. Ejecuta «Recalcular todo» en el borrador."
            ));
        }
    }
    index_by_id(&node.measurements, |line| &line.id, &label)?;
    for line in &node.measurements {
        let name = format!("{label}, metrado «{}»", line.name);
        parse(&line.count, QUANTITY_SCALE, &format!("{name}, factor"))?;
        parse(&line.length, QUANTITY_SCALE, &format!("{name}, largo"))?;
        for (value, field) in [
            (&line.width, "ancho"),
            (&line.height, "alto"),
            (&line.weight_per_meter, "peso por metro"),
        ] {
            if let Some(value) = value {
                parse(value, QUANTITY_SCALE, &format!("{name}, {field}"))?;
            }
        }
        if line.kind == MeasurementKind::Steel && line.weight_per_meter.is_none() {
            return Err(format!("{name}: indique el peso por metro del acero."));
        }
    }
    Ok(())
}

fn resource_exists(resources: &HashMap<&str, usize>, id: &str, field: &str) -> Result<(), String> {
    if !resources.contains_key(id) {
        return Err(format!("{field}: no existe el insumo «{id}»."));
    }
    Ok(())
}

pub(crate) fn resource_index(resources: &[Resource]) -> Result<HashMap<&str, usize>, String> {
    index_by_id(resources, |resource| &resource.id, "Insumos")
}
