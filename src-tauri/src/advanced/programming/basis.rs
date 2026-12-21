use super::*;
pub(super) fn basis(budget: &Budget, totals: &BudgetTotals) -> Result<Basis, String> {
    let calculated: HashMap<_, _> = totals
        .nodes
        .iter()
        .map(|total| (total.id.as_str(), total))
        .collect();
    let analyses: HashMap<_, _> = budget
        .analyses
        .iter()
        .map(|apu| (apu.id.as_str(), apu))
        .collect();
    let mut items = Vec::new();
    for node in budget
        .sub_budgets
        .iter()
        .flat_map(|sub| &sub.nodes)
        .filter(|node| node.kind == NodeKind::Item)
    {
        let value = calculated
            .get(node.id.as_str())
            .ok_or("Falta el cálculo de una partida.")?;
        items.push(PlannedItem {
            id: node.id.clone(),
            quantity: value.quantity.clone(),
            productivity: node
                .analysis_id
                .as_deref()
                .and_then(|id| analyses.get(id))
                .map(|apu| apu.productivity.clone()),
        });
    }
    items.sort_by(|left, right| left.id.cmp(&right.id));
    Ok(Basis {
        workday_hours: budget.workday_hours.clone(),
        items,
    })
}
