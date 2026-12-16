use crate::analysis::{calculate_analysis, empty_analysis_issue};
use crate::validation::{resource_index, validate_budget, BudgetValidation};
use crate::{AnalysisPreview, Budget, Resource};
use std::collections::HashMap;

/// Permite consultar también un análisis que aún no está vinculado a ninguna partida.
pub fn preview_analysis(
    budget: &Budget,
    resources: &[Resource],
    analysis_id: &str,
) -> Result<AnalysisPreview, String> {
    let index = resource_index(resources)?;
    let inputs = validate_budget(budget, &index, BudgetValidation::AllowPendingInDraft)?;
    if !budget.analyses.iter().any(|a| a.id == analysis_id) {
        return Err(format!(
            "No existe el análisis «{analysis_id}» en este presupuesto."
        ));
    }
    let reachable =
        crate::analysis_graph::reachable(&budget.analyses, std::iter::once(analysis_id));
    let mut children = HashMap::new();
    let mut selected = None;
    let mut issues = Vec::new();
    for position in crate::analysis_graph::order(&budget.analyses)? {
        let current = &budget.analyses[position];
        if !reachable.contains(current.id.as_str()) {
            continue;
        }
        let result = calculate_analysis(
            current,
            inputs.workday,
            resources,
            &index,
            &inputs.prices,
            &children,
            true,
        )?;
        let empty = empty_analysis_issue(current);
        children.insert(
            current.id.as_str(),
            (
                result.unit_price,
                !result.issues.is_empty() || empty.is_some(),
            ),
        );
        issues.extend(result.issues);
        issues.extend(empty);
        if current.id == analysis_id {
            selected = Some(result.totals);
        }
    }
    Ok(AnalysisPreview {
        totals: selected.expect("el análisis existe"),
        issues,
    })
}
