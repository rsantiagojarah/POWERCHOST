import type { Analysis, AnalysisPreview, Budget, BudgetPreview, BudgetTotals, Id, Project, ProjectCatalogs, ProjectSettings, Resource, ResourceUsage,
  StoredWorkspace, Workspace } from './model';
import type { TitleCatalogAction, TitleCatalogReceipt } from './title-catalog';

interface SaveOptions {
  defaultPath: string;
  filters: { name: string; extensions: string[] }[];
}

declare global {
  interface Window {
    __TAURI__?: {
      core: { invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> };
      window?: { getCurrentWindow(): {
        onCloseRequested(handler: (event: { preventDefault(): void }) => void): Promise<() => void>;
        destroy(): Promise<void>;
      } };
      dialog?: { save(options: SaveOptions): Promise<string | null> };
    };
  }
}

export function describeError(error: unknown): string {
  if (typeof error === 'string') return error;
  return error instanceof Error ? error.message : 'La operación falló.';
}

export function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const core = window.__TAURI__?.core;
  if (!core) return Promise.reject(new Error('Abre PowerChost desde la aplicación de escritorio.'));
  return core.invoke<T>(command, args);
}

export const loadWorkspace = () => invoke<StoredWorkspace>('load_workspace');

export const updateTitleCatalog = (expected_revision: number, action: TitleCatalogAction) =>
  invoke<TitleCatalogReceipt>('update_title_catalog', { expected_revision, action });

export const saveWorkspace = (expected_revision: number, data: Workspace) =>
  invoke<StoredWorkspace>('save_workspace', { expected_revision, data });

export const registerCatalogAnalysis = (expected_revision: number, project: Project, budget_id: Id, analysis: Analysis,
  catalogs?: ProjectCatalogs) =>
  invoke<StoredWorkspace>('register_catalog_analysis', { expected_revision, project, budget_id, analysis, catalogs });

export const registerCatalogAnalysisGraph = (expected_revision: number, project: Project, budget_id: Id, analyses: Analysis[],
  catalogs?: ProjectCatalogs) =>
  invoke<StoredWorkspace>('register_catalog_analysis_graph', { expected_revision, project, budget_id, analyses, catalogs });

export const previewBudget = (budget: Budget, resources: Resource[]) =>
  invoke<BudgetPreview>('preview_budget', { budget, resources });

export const previewAnalysis = (budget: Budget, resources: Resource[], analysis_id: Id) =>
  invoke<AnalysisPreview>('preview_analysis', { budget, resources, analysis_id });

export const previewResourceUsage = (budget: Budget, resources: Resource[], sub_budget_id: string) =>
  invoke<ResourceUsage[]>('preview_resource_usage', { budget, resources, sub_budget_id });

export const replaceResource = (budget: Budget, resources: Resource[], source_id: Id, destination_id: Id, factor: string) =>
  invoke<Analysis[]>('replace_resource', { budget, resources, source_id, destination_id, factor });

export const calculateBudget = (budget: Budget, resources: Resource[]) =>
  invoke<BudgetTotals>('calculate_budget', { budget, resources });

export async function selectExcelPath(name: string): Promise<string | null> {
  const dialog = window.__TAURI__?.dialog;
  if (!dialog) throw new Error('El selector de archivos no está disponible.');
  const fileName = name.replace(/[<>:"/\\|?*]/g, '-').trim() || 'Presupuesto';
  return dialog.save({
    defaultPath: `${fileName}.xlsx`,
    filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
  });
}

export type BudgetLetterhead = Pick<ProjectSettings, 'letterhead_left' | 'letterhead_right'>;

export async function exportBudget(budget: Budget, resources: Resource[], letterhead?: BudgetLetterhead): Promise<boolean> {
  const path = await selectExcelPath(budget.name);
  if (!path) return false;
  await invoke('export_budget', { budget, resources, path, letterhead });
  return true;
}
