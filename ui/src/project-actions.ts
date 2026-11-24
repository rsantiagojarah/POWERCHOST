import type { Field, OpenDialog } from './dialog';
import { calculateBudget } from './bridge';
import { createBudget, newId, type Budget, type Mutate, type Project, type SubBudget, type Workspace } from './model';
import { duplicateBudget } from './structure';

export type Selection = { project?: string; budget?: string; sub?: string; node?: string };

export interface ProjectActions {
  select: (selection: Selection) => void;
  mutate: Mutate;
  open: OpenDialog;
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

export function projectEditor({ open, mutate, select, data }: ProjectActions, current?: Project) {
  open({
    title: current ? 'Editar obra' : 'Nueva obra',
    fields: [
      { name: 'name', label: 'Nombre de la obra', value: current?.name },
      { name: 'client', label: 'Cliente', value: current?.client, required: false },
      { name: 'location', label: 'Ubicación', value: current?.location, required: false },
      projectFolderField(data.folders, current?.folder_id),
    ],
    apply(values) {
      const { name, client, location, folder_id } = values;
      const project: Project = {
        id: current?.id ?? newId(), name, client, location, folder_id: folder_id || null,
        budgets: current?.budgets ?? [createBudget()],
      };
      mutate((workspace) => {
        const existing = workspace.projects.find((item) => item.id === project.id);
        if (existing) Object.assign(existing, { name, client, location, folder_id: project.folder_id });
        else workspace.projects.push(project);
      });
      select({ project: project.id });
    },
  });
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
  open({
    title: copy ? 'Duplicar revisión' : current ? 'Editar revisión' : 'Nueva revisión',
    fields: [
      { name: 'name', label: 'Nombre de la revisión', value: copy ? `${current?.name} (copia)` : current?.name },
      { name: 'currency', label: 'Moneda', value: current?.currency ?? 'PEN', options: [
        { value: 'PEN', label: 'Soles (PEN)' }, { value: 'USD', label: 'Dólares (USD)' },
      ] },
      { name: 'workday_hours', label: 'Horas por jornada', value: current?.workday_hours ?? '8', decimals: 6 },
    ],
    apply(values) {
      const { name, currency, workday_hours } = values;
      if (!/[1-9]/.test(workday_hours)) return 'La jornada debe ser mayor que cero.';
      const budget = current && copy ? duplicateBudget(current, name) : current ?? createBudget();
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
