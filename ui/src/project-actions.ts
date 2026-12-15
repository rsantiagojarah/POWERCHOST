import type { Field, OpenDialog } from './dialog';
import { calculateBudget } from './bridge';
import { createBudget, newId, type Budget, type Mutate, type Project, type ProjectCatalogs, type SubBudget, type Workspace } from './model';
import { projectCurrencyOptions, updateCatalogLabels } from './project-catalog-data';
import type { ProjectFormValues } from './project-form';
import { duplicateBudget } from './structure';

export type Selection = { project?: string; budget?: string; sub?: string; node?: string };

export function selectedContext(projects: Project[], selection: Selection) {
  const project = projects.find((entry) => entry.id === selection.project) ?? projects[0];
  const budget = project?.budgets.find((entry) => entry.id === selection.budget) ?? project?.budgets[0];
  const sub = budget?.sub_budgets.find((entry) => entry.id === selection.sub) ?? budget?.sub_budgets[0];
  const node = sub?.nodes.find((entry) => entry.id === selection.node) ?? sub?.nodes.find((entry) => entry.kind === 'item');
  return { project, budget, sub, node };
}

export interface ProjectActions {
  select: (selection: Selection) => void;
  mutate: Mutate;
  open: OpenDialog;
  openProject: (project?: Project) => void;
  data: Workspace;
  isRecalculationPending: (id: Budget['id']) => boolean;
}

function projectFolderField(folders: Workspace['folders'], value?: Project['folder_id']): Field {
  return {
    name: 'folder_id', label: 'Carpeta', value, required: false, options: [
      { value: '', label: 'Sin carpeta' }, ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
    ],
  };
}

export function projectEditor(actions: ProjectActions, current?: Project) {
  actions.openProject(current);
}

export function applyProjectForm({ mutate, select }: ProjectActions, current: Project | undefined,
  { folder_id, settings, ...fields }: ProjectFormValues, catalogs: ProjectCatalogs) {
  const details = { ...fields, folder_id: folder_id || null, settings };
  const id = current?.id ?? newId();
  const budget = current ? undefined : createBudget(settings);
  mutate((workspace) => {
    workspace.catalogs = catalogs;
    const existing = workspace.projects.find((item) => item.id === id);
    if (existing) Object.assign(existing, details);
    else if (budget) workspace.projects.push({ id, ...details, budgets: [budget] });
    updateCatalogLabels(workspace.projects, catalogs);
  });
  select({ project: id });
}

export function copyProject({ open, mutate, select, data }: ProjectActions, source: Project, reveal: (folder: string) => void) {
  open({
    title: 'Copiar obra',
    action: 'Copiar',
    fields: [
      { name: 'name', label: 'Nombre de la obra', value: `${source.name} (copia)` },
      { ...projectFolderField(data.folders, source.folder_id), label: 'Carpeta de destino' },
    ],
    apply({ name, folder_id }) {
      const copiedIds = new Map<string, string>();
      const project: Project = {
        ...source, id: newId(), name, folder_id: folder_id || null, group_number: null,
        budgets: source.budgets.map((budget) => duplicateBudget(budget, budget.name, copiedIds)),
      };
      mutate((workspace) => workspace.projects.push(project));
      select({ project: project.id });
      reveal(folder_id);
    },
  });
}

export function folderEditor({ open, mutate, data }: ProjectActions) {
  open({
    title: 'Nueva carpeta',
    fields: [
      { name: 'name', label: 'Nombre de la carpeta' },
      { name: 'parent_id', label: 'Carpeta superior', value: '', required: false, options: [
        { value: '', label: 'Raíz' }, ...data.folders.map((folder) => ({ value: folder.id, label: folder.name })),
      ] },
    ],
    apply({ name, parent_id }) {
      const folder = { id: newId(), name, parent_id: parent_id || null };
      mutate((workspace) => workspace.folders.push(folder));
    },
  });
}

export function budgetEditor(actions: ProjectActions, project: Project, current?: Budget, copy = false) {
  const { open, mutate, select } = actions;
  const currency = current?.currency ?? project.settings?.default_currency ?? 'PEN';
  const currencies = projectCurrencyOptions(actions.data.catalogs, currency);
  open({
    title: copy ? 'Duplicar revisión' : current ? 'Editar revisión' : 'Nueva revisión',
    fields: [
      { name: 'name', label: 'Nombre de la revisión', value: copy ? `${current?.name} (copia)` : current?.name },
      { name: 'currency', label: 'Moneda', value: currency, options: currencies },
      { name: 'workday_hours', label: 'Horas por jornada', value: current?.workday_hours ?? project.settings?.default_workday_hours ?? '8', decimals: 6 },
    ],
    apply(values) {
      const { name, currency, workday_hours } = values;
      if (!/[1-9]/.test(workday_hours)) return 'La jornada debe ser mayor que cero.';
      const budget = current && copy ? duplicateBudget(current, name) : current ?? createBudget(project.settings);
      mutate((workspace) => {
        const work = workspace.projects.find((item) => item.id === project.id);
        if (!work) return;
        const existing = work.budgets.find((item) => item.id === budget.id);
        if (existing) Object.assign(existing, values);
        else work.budgets.push({ ...budget, name, currency, workday_hours });
      });
      select({ project: project.id, budget: budget.id });
    },
  });
}

export function subBudgetEditor(actions: ProjectActions, project: Project, budget: Budget, current?: SubBudget) {
  actions.open({
    title: current ? 'Editar subpresupuesto' : 'Nuevo subpresupuesto',
    fields: [{ name: 'name', label: 'Nombre del subpresupuesto', value: current?.name }],
    apply({ name }) {
      const id = current?.id ?? newId();
      actions.mutate((workspace) => {
        const target = workspace.projects.find((item) => item.id === project.id)
          ?.budgets.find((item) => item.id === budget.id);
        const existing = target?.sub_budgets.find((item) => item.id === id);
        if (existing) existing.name = name;
        else target?.sub_budgets.push({ id, name, nodes: [] });
      });
      actions.select({ project: project.id, budget: budget.id, sub: id });
    },
  });
}

export function closeBudget(actions: ProjectActions, project: Project, budget: Budget) {
  actions.open({
    title: 'Cerrar revisión', action: 'Cerrar revisión',
    description: 'Al guardar, esta revisión quedará protegida. Puedes duplicarla para elaborar una nueva versión.',
    async apply() {
      await calculateBudget(budget, actions.data.resources);
      actions.mutate((workspace) => {
        const current = workspace.projects.find((item) => item.id === project.id)
          ?.budgets.find((item) => item.id === budget.id);
        if (current) current.status = 'closed';
      });
    },
  });
}
