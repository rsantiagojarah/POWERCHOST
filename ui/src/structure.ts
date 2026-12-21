import { newId, type Analysis, type Budget, type BudgetNode, type Id } from './model';

export interface TreeRow {
  node: BudgetNode;
  depth: number;
  hasChildren: boolean;
}

export function visibleTree(nodes: BudgetNode[], collapsed: ReadonlySet<Id>): TreeRow[] {
  const children = new Map<Id | null, BudgetNode[]>();
  for (const node of nodes) {
    const parent = node.parent_id ?? null;
    const siblings = children.get(parent) ?? [];
    siblings.push(node);
    children.set(parent, siblings);
  }
  const stack = (children.get(null) ?? []).map((node) => ({ node, depth: 0 })).reverse();
  const rows: TreeRow[] = [];
  while (stack.length) {
    const { node, depth } = stack.pop()!;
    const descendants = children.get(node.id) ?? [];
    rows.push({ node, depth, hasChildren: descendants.length > 0 });
    if (collapsed.has(node.id)) continue;
    for (let index = descendants.length - 1; index >= 0; index--) {
      stack.push({ node: descendants[index], depth: depth + 1 });
    }
  }
  return rows;
}

export function subtree(nodes: BudgetNode[], id: Id): BudgetNode[] {
  const children = new Map<Id, Id[]>();
  for (const node of nodes) {
    if (!node.parent_id) continue;
    const ids = children.get(node.parent_id) ?? [];
    ids.push(node.id);
    children.set(node.parent_id, ids);
  }
  const selected = new Set<Id>();
  const pending = [id];
  while (pending.length) {
    const current = pending.pop()!;
    if (selected.has(current)) continue;
    selected.add(current);
    for (const child of children.get(current) ?? []) pending.push(child);
  }
  return nodes.filter((node) => selected.has(node.id));
}

export function orderNeighbor(nodes: BudgetNode[], id: Id, direction: number): BudgetNode | undefined {
  if (direction !== -1 && direction !== 1) return undefined;
  const selected = nodes.find((node) => node.id === id);
  if (!selected) return undefined;
  const siblings = nodes.filter((node) => (node.parent_id ?? null) === (selected.parent_id ?? null));
  return siblings[siblings.indexOf(selected) + direction];
}

export function moveNode(nodes: BudgetNode[], id: Id, direction: number): boolean {
  const neighbor = orderNeighbor(nodes, id, direction);
  if (!neighbor) return false;
  const ordered = visibleTree(nodes, new Set()).map(({ node }) => node);
  const ids = new Set(subtree(nodes, id).map((node) => node.id));
  const block = ordered.filter((node) => ids.has(node.id));
  const remaining = ordered.filter((node) => !ids.has(node.id));
  const position = remaining.findIndex((node) => node.id === neighbor.id) +
    (direction === 1 ? subtree(remaining, neighbor.id).length : 0);
  const result = [...remaining.slice(0, position), ...block, ...remaining.slice(position)];
  for (let index = 0; index < result.length; index++) nodes[index] = result[index];
  return true;
}

export function duplicateAnalysis(analysis: Analysis, name = analysis.name): Analysis {
  return { ...analysis, id: newId(), code: null, own_code: '', origin: null, name,
    components: analysis.components.map((item) => ({ ...item, id: newId() })) };
}

export function cloneNodes(nodes: BudgetNode[], newParent?: Id | null): BudgetNode[] {
  const ids = new Map(nodes.map((node) => [node.id, newId()]));
  return nodes.map((node) => ({
    ...node, id: ids.get(node.id)!, parent_id: ids.get(node.parent_id ?? '') ?? newParent ?? null,
    measurements: node.measurements.map((item) => ({ ...item, id: newId() })),
  }));
}

export function duplicateBudget(source: Budget, name: string, copiedIds?: Map<Id, Id>): Budget {
  const budget = structuredClone(source);
  const analyses = budget.analyses.map((analysis) => {
    const components = analysis.components.map((component) => ({ ...component, id: newId() }));
    if (!copiedIds) return { ...analysis, components };
    const id = copiedIds.get(analysis.id) ?? newId();
    copiedIds.set(analysis.id, id);
    return { ...analysis, id, code: null, components };
  });
  const mapped = new Map(budget.analyses.map((analysis, index) => [analysis.id, analyses[index].id]));
  for (const analysis of analyses) for (const component of analysis.components) {
    if (component.sub_analysis_id) component.sub_analysis_id = mapped.get(component.sub_analysis_id) ?? component.sub_analysis_id;
  }
  const sub_budgets = budget.sub_budgets.map((sub) => ({
    ...sub, id: newId(), nodes: cloneNodes(sub.nodes).map((node) => ({
      ...node, analysis_id: mapped.get(node.analysis_id ?? '') ?? null,
    })),
  }));
  const subIds = new Map(budget.sub_budgets.map((sub, index) => [sub.id, sub_budgets[index].id]));
  for (const lines of [budget.footer.lines, ...(budget.footer.sub_footers ?? []).map(item => item.lines)]) {
    for (const line of lines ?? []) for (const row of line.breakdown?.rows ?? []) {
      if (row.analysis_id) row.analysis_id = mapped.get(row.analysis_id) ?? row.analysis_id;
    }
  }
  if (budget.footer.sub_footers) {
    budget.footer.sub_footers = budget.footer.sub_footers.map((item) => ({
      ...item, sub_budget_id: subIds.get(item.sub_budget_id) ?? item.sub_budget_id,
    }));
  }
  return { ...budget, id: newId(), name, status: 'draft', analyses, sub_budgets };
}
