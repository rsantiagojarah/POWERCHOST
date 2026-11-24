import type { Budget, BudgetNode } from './model';
import { analysisUnitKey } from './node-actions';

export function pendingAnalysisUnits(budget: Budget): { node: BudgetNode; unit: string }[] {
  const units = new Map(budget.analyses.map(({ id, unit }) => [id, unit]));
  const changes: { node: BudgetNode; unit: string }[] = [];
  for (const sub of budget.sub_budgets) {
    for (const node of sub.nodes) {
      if (node.kind !== 'item' || !node.analysis_id) continue;
      const unit = units.get(node.analysis_id);
      if (unit && analysisUnitKey(unit) !== analysisUnitKey(node.unit)) changes.push({ node, unit });
    }
  }
  return changes;
}
