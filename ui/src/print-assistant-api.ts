import { invoke } from './bridge';
import type { Budget, Id, Project, ProjectCatalogs, Resource } from './model';
import type { BudgetVersion } from './planning-api';
import { prepareUnifiedIndexCatalogs } from './unified-indices';

export type PrintSelection = {
  summary: boolean;
  expenses: boolean;
  total_supplies: boolean;
  budgets: Id[];
  analyses: Id[];
  supplies: Id[];
  formulas: Id[];
  groupings: Id[];
};

export type PrintContext = {
  project: Project;
  budget: Budget;
  data: { resources: Resource[]; catalogs?: ProjectCatalogs };
  revision: number;
  saved: boolean;
  formulaPending: boolean;
};

export function selectPrintDirectory(current: string) {
  return invoke<string | null>('select_print_directory', { current });
}

export function exportPrintReports(context: PrintContext, version: BudgetVersion, formulaVersion: number,
  selection: PrintSelection, path: string) {
  const { project, budget, data } = context;
  return invoke<number>('export_print_reports', {
    ...version, expected_formula_version: formulaVersion, path, selection,
    project: { ...project, budgets: [] }, budget, resources: data.resources,
    catalogs: prepareUnifiedIndexCatalogs(data.catalogs),
  });
}
