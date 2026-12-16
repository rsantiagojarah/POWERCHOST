import type { Budget, Id, Project, SubBudget, Workspace } from './model';
import { cloneNodes, duplicateAnalysis, duplicateBudget, visibleTree } from './structure';
import { numberNodes } from './node-level';
import { nextCode } from './node-actions';
import { reachableAnalyses } from './subanalysis';
export type BrowserClipboard = { kind: 'project'; mode: 'copy'; project: Project } |
  { kind: 'project'; mode: 'cut'; id: Id; name: string } | { kind: 'sub'; budget: Budget };

function copyName(name: string, entries: { name: string }[]) {
  const names = new Set(entries.map(entry => entry.name.trim().toLocaleLowerCase()));
  let candidate = `${name} (copia)`, index = 2;
  while (names.has(candidate.toLocaleLowerCase())) candidate = `${name} (copia ${index++})`;
  return candidate;
}

function missingResources(data: Workspace, budgets: Budget[]) {
  const resources = new Set(data.resources.map(entry => entry.id));
  return budgets.some(budget => budget.analyses.some(analysis => analysis.components.some(component =>
    !component.sub_analysis_id && !resources.has(component.resource_id))));
}

export function projectPasteError(data: Workspace, clip: BrowserClipboard, folder: Id): string | undefined {
  if (clip.kind !== 'project') return 'Primero copia o corta una obra.';
  if (folder && !data.folders.some(entry => entry.id === folder)) return 'La carpeta de destino ya no existe.';
  if (clip.mode === 'cut') {
    const source = data.projects.find(entry => entry.id === clip.id);
    if (!source) return 'La obra cortada ya no está disponible.';
    if ((source.folder_id ?? '') === folder) return 'La obra ya está en esta carpeta. Elige otra carpeta para pegar.';
  } else {
    const settings = clip.project.settings;
    if (settings?.client_id != null && !data.catalogs?.clients.some(entry => entry.id === settings.client_id)) return 'El cliente de la obra copiada ya no existe en el catálogo. Vuelve a copiar la obra.';
    if (settings?.location_id != null && !data.catalogs?.locations.some(entry => entry.id === settings.location_id)) return 'La ubicación de la obra copiada ya no existe en el catálogo. Vuelve a copiar la obra.';
    if (missingResources(data, clip.project.budgets)) return 'Hay insumos de la obra copiada que ya no están disponibles.';
  }
}

export function pasteProject(data: Workspace, clip: BrowserClipboard, folder: Id, id: Id): string | undefined {
  const problem = projectPasteError(data, clip, folder);
  if (problem || clip.kind !== 'project') return problem;
  if (clip.mode === 'cut') data.projects.find(entry => entry.id === clip.id)!.folder_id = folder || null;
  else {
    const source = structuredClone(clip.project), ids = new Map<Id, Id>();
    data.projects.push({ ...source, id, group_number: null, folder_id: folder || null,
      name: copyName(source.name, data.projects), budgets: source.budgets.map(budget => duplicateBudget(budget, budget.name, ids)) });
  }
}

export function copySub(budget: Budget, sub: SubBudget): BrowserClipboard {
  const ids = reachableAnalyses(budget.analyses, sub.nodes.flatMap(node => node.analysis_id ? [node.analysis_id] : []));
  return { kind: 'sub', budget: structuredClone({ ...budget, sub_budgets: [sub], analyses: budget.analyses.filter(entry => ids.has(entry.id)) }) };
}

export function subPasteError(data: Workspace, clip: BrowserClipboard, budget: Budget): string | undefined {
  if (budget.status !== 'draft') return 'La revisión está cerrada. Pega en una revisión en borrador.';
  if (clip.kind !== 'sub') return 'Primero copia un subpresupuesto.';
  if (clip.budget.currency !== budget.currency) return `El subpresupuesto usa ${clip.budget.currency}. El destino debe usar la misma moneda.`;
  const sub = clip.budget.sub_budgets[0];
  if (!sub) return 'El subpresupuesto copiado ya no está disponible.';
  const analyses = new Set(clip.budget.analyses.map(entry => entry.id));
  if (sub.nodes.some(node => node.analysis_id && !analyses.has(node.analysis_id))) return 'El subpresupuesto contiene un APU no disponible.';
  if (clip.budget.analyses.some(analysis => analysis.components.some(component =>
    component.sub_analysis_id && !analyses.has(component.sub_analysis_id)))) return 'El subpresupuesto contiene una subpartida no disponible.';
  if (missingResources(data, [clip.budget])) return 'Hay insumos del subpresupuesto que ya no están disponibles.';
}

export function pasteSub(data: Workspace, clip: BrowserClipboard, projectId: Id, budgetId: Id, id: Id): string | undefined {
  const budget = data.projects.find(entry => entry.id === projectId)?.budgets.find(entry => entry.id === budgetId);
  if (!budget) return 'La revisión de destino ya no existe.';
  const problem = subPasteError(data, clip, budget);
  if (problem || clip.kind !== 'sub') return problem;
  const source = clip.budget.sub_budgets[0];
  const copies = clip.budget.analyses.map(analysis => ({ ...duplicateAnalysis(analysis), own_code: analysis.own_code ?? '' }));
  const ids = new Map(clip.budget.analyses.map((analysis, index) => [analysis.id, copies[index].id]));
  for (const analysis of copies) for (const component of analysis.components) {
    if (component.sub_analysis_id) component.sub_analysis_id = ids.get(component.sub_analysis_id) ?? component.sub_analysis_id;
  }
  const nodes = cloneNodes(source.nodes).map(node => ({ ...node, analysis_id: ids.get(node.analysis_id ?? '') ?? null }));
  const sub: SubBudget = { id, name: copyName(source.name, budget.sub_budgets), nodes };
  const used = new Set(copies.flatMap(analysis => analysis.components.map(component => component.resource_id)));
  const prices = new Set(budget.prices.map(price => price.resource_id));
  budget.analyses.push(...copies);
  budget.prices.push(...structuredClone(clip.budget.prices.filter(price => used.has(price.resource_id) && !prices.has(price.resource_id))));
  if (budget.consecutive_items) sub.nodes = numberNodes(budget, id, visibleTree(nodes, new Set()).map(row => row.node), BigInt(nextCode(budget, [], null)));
  budget.sub_budgets.push(sub);
}

export function moveSub(budget: Budget, id: Id, direction: number): boolean {
  if (budget.status !== 'draft' || (direction !== -1 && direction !== 1)) return false;
  const index = budget.sub_budgets.findIndex(entry => entry.id === id), target = index + direction;
  if (index < 0 || target < 0 || target >= budget.sub_budgets.length) return false;
  [budget.sub_budgets[index], budget.sub_budgets[target]] = [budget.sub_budgets[target], budget.sub_budgets[index]];
  return true;
}
