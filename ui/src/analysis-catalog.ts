import type { AnalysisPickerFilters } from './analysis-picker-filters';
import { amount, type Analysis, type Budget, type Id, type Project } from './model';
import { analysisUnitKey } from './node-actions';
import { duplicateAnalysis } from './structure';
import { reachableAnalyses } from './subanalysis';

export interface AnalysisCatalog {
  project: Project;
  projects: Project[];
  register: (analysis: Analysis, descendants?: Analysis[]) => Promise<Analysis>;
}

export interface CatalogEntry {
  key: string;
  project: Project;
  budget: Budget;
  analysis: Analysis;
  local: boolean;
}

export type AnalysisData = Pick<Analysis, 'name' | 'unit' | 'own_code'>;

export function analysisGroup(project: Project) {
  return project.settings?.analysis_group || (project.group_number == null ? 'Gr. Ppto (Auto)' : `Gr. Ppto ${project.group_number}`);
}

export function analysisCode(analysis?: Analysis) {
  return analysis?.code == null ? '(Auto)' : String(analysis.code);
}

export function catalogKey(budgetId: Id, analysisId: Id) {
  return JSON.stringify([budgetId, analysisId]);
}

function entriesFor(project: Project, budget: Budget, local: boolean): CatalogEntry[] {
  return budget.analyses.map((analysis) => ({
    key: catalogKey(budget.id, analysis.id), project, budget, analysis, local,
  }));
}

export function catalogEntries(catalog: AnalysisCatalog, budget: Budget, includeOtherRevisions: boolean): CatalogEntry[] {
  const local = entriesFor(catalog.project, budget, true);
  if (!includeOtherRevisions) return local;
  return [
    ...local,
    ...catalog.projects.flatMap((project) => project.budgets
      .filter((other) => other.id !== budget.id)
      .flatMap((other) => entriesFor(project, other, false))),
  ];
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

export function filterCatalog(entries: CatalogEntry[], filters: AnalysisPickerFilters['values'],
  lockedUnit?: string, initialKey?: string, preparedKey?: string) {
  const code = normalize(filters.code);
  const description = normalize(filters.description);
  const group = normalize(filters.group ?? '').replace(/\s+/g, ' ');
  const exactGroup = /^gr\. ppto (?:\d+|\(auto\))$/.test(group);
  const unit = analysisUnitKey(filters.unit);
  const productivity = filters.productivity.trim().replace(',', '.');
  return entries.filter(({ key, project, budget, analysis }) => {
    if (key === preparedKey) return true;
    if (lockedUnit !== undefined && key !== initialKey && analysisUnitKey(analysis.unit) !== analysisUnitKey(lockedUnit)) return false;
    const groupLabel = normalize(analysisGroup(project));
    const groupMatches = exactGroup ? groupLabel === group :
      [groupLabel, normalize(project.name), normalize(budget.name)].some((value) => value.includes(group));
    return (lockedUnit !== undefined || analysisUnitKey(analysis.unit).includes(unit)) &&
      amount(analysis.productivity, 4).replaceAll(',', '').startsWith(productivity) &&
      (String(analysis.code ?? '').includes(code) || normalize(analysis.own_code ?? '').includes(code) ||
        normalize(analysis.id) === code) &&
      groupMatches &&
      normalize(analysis.name).includes(description);
  });
}

export function localCatalogAnalysis(budget: Budget, project: Project, entry: CatalogEntry) {
  if (entry.local) return entry.analysis;
  return budget.analyses.find((analysis) => (project.id === entry.project.id && analysis.id === entry.analysis.id) ||
    (analysis.origin?.project_id === entry.project.id && analysis.origin.analysis_id === entry.analysis.id));
}

export function copyCatalogAnalysis(entry: CatalogEntry): Analysis {
  return {
    ...duplicateAnalysis(entry.analysis),
    own_code: entry.analysis.own_code ?? '',
    origin: { project_id: entry.project.id, analysis_id: entry.analysis.id },
  };
}

export function copyCatalogGraph(entry: CatalogEntry): { root: Analysis; descendants: Analysis[] } {
  const ids = reachableAnalyses(entry.budget.analyses, [entry.analysis.id]);
  const originals = entry.budget.analyses.filter(a => ids.has(a.id));
  const copies = originals.map(a => ({ ...duplicateAnalysis(a), own_code: a.own_code ?? '' }));
  const mapped = new Map(originals.map((a, i) => [a.id, copies[i].id]));
  for (const copy of copies) for (const component of copy.components) {
    if (component.sub_analysis_id) component.sub_analysis_id = mapped.get(component.sub_analysis_id) ?? component.sub_analysis_id;
  }
  const root = copies.find(a => a.id === mapped.get(entry.analysis.id))!;
  root.own_code = entry.analysis.own_code ?? '';
  root.origin = { project_id: entry.project.id, analysis_id: entry.analysis.id };
  return { root, descendants: copies.filter(a => a !== root) };
}
