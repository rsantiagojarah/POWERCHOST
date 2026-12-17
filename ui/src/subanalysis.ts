import { newId, type Analysis, type Budget, type Component, type Id } from './model';

export function reachableAnalyses(analyses: readonly Analysis[], roots: readonly Id[]): Set<Id> {
  const byId = new Map(analyses.map(analysis => [analysis.id, analysis]));
  const seen = new Set<Id>();
  const pending = [...roots];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const component of byId.get(id)?.components ?? []) {
      if (component.sub_analysis_id) pending.push(component.sub_analysis_id);
    }
  }
  return seen;
}

export function wouldCreateCycle(analyses: readonly Analysis[], parent: Id, child: Id): boolean {
  return parent === child || reachableAnalyses(analyses, [child]).has(parent);
}

export function subanalysisRejection(analyses: readonly Analysis[], parentId: Id, childId: Id): string | undefined {
  return wouldCreateCycle(analyses, parentId, childId) ? 'La subpartida crearía una referencia circular.' : undefined;
}

export function placeSubanalysis(budget: Budget, parentId: Id, child: Analysis, isNew: boolean, beforeId?: Id): boolean {
  if (budget.status !== 'draft') return false;
  const parent = budget.analyses.find(analysis => analysis.id === parentId);
  const present = budget.analyses.some(analysis => analysis.id === child.id);
  if (!parent || (isNew ? present : !present)) return false;
  const graph = isNew ? [...budget.analyses, child] : budget.analyses;
  if (wouldCreateCycle(graph, parentId, child.id)) return false;
  if (isNew) budget.analyses.push(child);
  const component: Component = { id: newId(), resource_id: '', sub_analysis_id: child.id, mode: 'quantity', factor: '' };
  const index = beforeId ? parent.components.findIndex(item => item.id === beforeId) : -1;
  if (index >= 0) parent.components.splice(index, 0, component);
  else parent.components.push(component);
  return true;
}

export function cycleAncestors(analyses: readonly Analysis[], target: Id): Set<Id> {
  const parents = new Map<Id, Id[]>();
  for (const analysis of analyses) for (const component of analysis.components) {
    if (!component.sub_analysis_id) continue;
    const list = parents.get(component.sub_analysis_id) ?? [];
    list.push(analysis.id);
    parents.set(component.sub_analysis_id, list);
  }
  const forbidden = new Set<Id>();
  const pending = [target];
  while (pending.length) {
    const id = pending.pop()!;
    if (forbidden.has(id)) continue;
    forbidden.add(id);
    for (const parent of parents.get(id) ?? []) pending.push(parent);
  }
  return forbidden;
}

export function activeAnalysisPath(analyses: readonly Analysis[], root: Id | null | undefined, path: readonly Id[]): Id[] {
  if (!root || !analyses.some(a => a.id === root)) return [];
  const result = [root];
  for (const id of path) {
    const parent = analyses.find(a => a.id === result.at(-1));
    if (!parent?.components.some(c => c.sub_analysis_id === id) || !analyses.some(a => a.id === id) || result.includes(id)) break;
    result.push(id);
  }
  return result;
}
