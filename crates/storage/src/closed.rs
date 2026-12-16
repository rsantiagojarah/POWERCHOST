use std::collections::{HashMap, HashSet};

use powerchost_domain::{calculate_budget, consolidate_resources, BudgetStatus, Workspace};

pub(crate) fn protect(previous: &Workspace, candidate: &Workspace) -> Result<(), String> {
    let budgets: HashMap<_, _> = candidate
        .projects
        .iter()
        .flat_map(|project| {
            project
                .budgets
                .iter()
                .map(|budget| (budget.id.as_str(), (&project.id, budget)))
        })
        .collect();
    let resources: HashMap<_, _> = candidate
        .resources
        .iter()
        .map(|resource| (&resource.id, resource))
        .collect();
    let mut locked_budgets = HashSet::new();
    let mut locked_resources = HashSet::new();

    for project in &previous.projects {
        for budget in &project.budgets {
            if budget.status != BudgetStatus::Closed {
                continue;
            }
            if budgets.get(budget.id.as_str()) != Some(&(&project.id, budget)) {
                return Err(format!(
                    "El presupuesto cerrado «{}» debe conservarse en su obra.",
                    budget.name
                ));
            }
            locked_budgets.insert(budget.id.as_str());
            locked_resources.extend(
                budget
                    .analyses
                    .iter()
                    .flat_map(|analysis| &analysis.components)
                    .map(|component| &component.resource_id),
            );
        }
    }

    for resource in &previous.resources {
        if locked_resources.contains(&resource.id) && resources.get(&resource.id) != Some(&resource)
        {
            return Err(format!(
                "El insumo «{}» se usa en un presupuesto cerrado. Crea otro insumo para cambiar su ficha.",
                resource.name
            ));
        }
    }

    for (_, budget) in budgets.values() {
        if budget.status == BudgetStatus::Closed && !locked_budgets.contains(budget.id.as_str()) {
            let totals = calculate_budget(budget, &candidate.resources).map_err(|error| {
                format!(
                    "No se pudo cerrar el presupuesto «{}». {error}",
                    budget.name
                )
            })?;
            if budget
                .analyses
                .iter()
                .any(|a| a.components.iter().any(|c| c.sub_analysis_id.is_some()))
            {
                consolidate_resources(budget, &totals).map_err(|error| {
                    format!("No se pudo cerrar el presupuesto «{}»: no se puede consolidar sus insumos. {error}", budget.name)
                })?;
            }
        }
    }

    Ok(())
}
