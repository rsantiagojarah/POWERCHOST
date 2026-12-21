use std::collections::{HashMap, HashSet};

use powerchost_domain::{
    consolidate_resources, Analysis, AnalysisTotals, Budget, BudgetTotals, ComponentMode, Footer,
    Node, NodeTotals, Resource, ResourceContribution, ResourceKind, SubBudget,
};
use rust_decimal::Decimal;

use crate::planning_values::{decimal, multiply};
use crate::PlanningOptions;

pub(crate) struct ResourceIndex<'a> {
    analyses: HashMap<&'a str, &'a Analysis>,
    calculated: HashMap<&'a str, &'a AnalysisTotals>,
    resources: HashMap<&'a str, &'a Resource>,
    prices: HashMap<&'a str, &'a str>,
    cache: HashMap<String, UnitResources>,
    budget: &'a Budget,
}

pub(crate) struct ResourcePart<'a> {
    pub reference: ResourceReference<'a>,
    pub unit_quantity: Decimal,
    pub quantity: Decimal,
    pub unit_amount: Decimal,
}

#[derive(Clone, Copy)]
pub(crate) struct ResourceReference<'a> {
    pub resource: &'a Resource,
    pub price: Option<&'a str>,
    pub physical: bool,
}

struct UnitResources {
    contributions: Vec<ResourceContribution>,
    measured: HashSet<String>,
}

impl<'a> ResourceIndex<'a> {
    pub(crate) fn new(
        budget: &'a Budget,
        totals: &'a BudgetTotals,
        resources: &'a [Resource],
    ) -> Result<Self, String> {
        let index = Self {
            analyses: budget
                .analyses
                .iter()
                .map(|analysis| (analysis.id.as_str(), analysis))
                .collect(),
            calculated: totals
                .analyses
                .iter()
                .map(|result| (result.id.as_str(), result))
                .collect(),
            resources: resources
                .iter()
                .map(|resource| (resource.id.as_str(), resource))
                .collect(),
            prices: budget
                .prices
                .iter()
                .map(|price| (price.resource_id.as_str(), price.amount.as_str()))
                .collect(),
            cache: HashMap::new(),
            budget,
        };
        if index.analyses.len() != budget.analyses.len()
            || index.calculated.len() != totals.analyses.len()
            || index.resources.len() != resources.len()
            || index.prices.len() != budget.prices.len()
        {
            return Err("Hay análisis o insumos con identificadores repetidos.".into());
        }
        Ok(index)
    }

    pub(crate) fn parts(
        &mut self,
        node: &Node,
        result: &NodeTotals,
    ) -> Result<Vec<ResourcePart<'a>>, String> {
        let analysis = node
            .analysis_id
            .as_deref()
            .ok_or_else(|| format!("Falta el APU de la partida {}.", node.code))?;
        if !self.cache.contains_key(analysis) {
            let contributions = self.project_unit(node, result, analysis)?;
            self.cache.insert(analysis.into(), contributions);
        }
        let factor = decimal(&result.quantity)?;
        let projection = &self.cache[analysis];
        projection
            .contributions
            .iter()
            .map(|entry| {
                let resource = self
                    .resources
                    .get(entry.resource_id.as_str())
                    .ok_or_else(|| {
                        format!(
                            "No existe el insumo «{}» de la partida {}.",
                            entry.resource_id, node.code
                        )
                    })?;
                let physical = projection.measured.contains(&entry.resource_id);
                let price = if physical {
                    self.prices.get(entry.resource_id.as_str()).copied()
                } else {
                    None
                };
                Ok(ResourcePart {
                    reference: ResourceReference {
                        resource,
                        price,
                        physical,
                    },
                    unit_quantity: entry.quantity,
                    quantity: multiply(entry.quantity, factor)?,
                    unit_amount: entry.amount,
                })
            })
            .collect()
    }

    fn project_unit(
        &self,
        node: &Node,
        result: &NodeTotals,
        root: &str,
    ) -> Result<UnitResources, String> {
        let mut seen = HashSet::new();
        let mut pending = vec![root];
        let mut analyses = Vec::new();
        let mut calculated = Vec::new();
        while let Some(id) = pending.pop() {
            if !seen.insert(id) {
                continue;
            }
            let analysis = self
                .analyses
                .get(id)
                .ok_or_else(|| format!("No existe el APU «{id}»."))?;
            let computation = self
                .calculated
                .get(id)
                .ok_or_else(|| format!("Falta calcular el APU «{}».", analysis.name))?;
            analyses.push((*analysis).clone());
            calculated.push((*computation).clone());
            pending.extend(
                analysis
                    .components
                    .iter()
                    .filter_map(|part| part.sub_analysis_id.as_deref()),
            );
        }
        let measured = analyses
            .iter()
            .flat_map(|analysis| &analysis.components)
            .filter(|part| {
                part.sub_analysis_id.is_none() && part.mode != ComponentMode::PercentLabor
            })
            .map(|part| part.resource_id.clone())
            .collect();
        // El consolidador de dominio expande subanálisis y excluye porcentajes de la cantidad física.
        let scope = Budget {
            id: self.budget.id.clone(),
            name: self.budget.name.clone(),
            currency: self.budget.currency.clone(),
            status: self.budget.status,
            workday_hours: self.budget.workday_hours.clone(),
            direct_administration: self.budget.direct_administration,
            consecutive_items: self.budget.consecutive_items,
            sub_budgets: vec![SubBudget {
                id: String::new(),
                name: String::new(),
                nodes: vec![node.clone()],
            }],
            prices: Vec::new(),
            analyses,
            footer: Footer::default(),
        };
        let unit = BudgetTotals {
            nodes: vec![NodeTotals {
                quantity: "1".into(),
                ..result.clone()
            }],
            analyses: calculated,
            direct_cost: String::new(),
            overhead: String::new(),
            profit: String::new(),
            subtotal: String::new(),
            tax: String::new(),
            total: String::new(),
            footer_lines: Vec::new(),
            footer_error: None,
        };
        Ok(UnitResources {
            contributions: consolidate_resources(&scope, &unit)?,
            measured,
        })
    }
}

pub(crate) fn included(kind: ResourceKind, options: &PlanningOptions) -> bool {
    match kind {
        ResourceKind::Labor => options.labor,
        ResourceKind::Material => options.material,
        ResourceKind::Equipment => options.equipment,
    }
}
