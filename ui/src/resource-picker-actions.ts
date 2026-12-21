import { newId, type ProjectCatalogs, type Resource, type Workspace } from './model';
import { footerResourceIds } from './footer-model';
import { resourceKey } from './analysis-resources';
import { readResource } from './resource-fields';

export function duplicateResource(original: Resource, values: Record<string, string>, resources: Resource[],
  catalogs?: ProjectCatalogs): Resource | string {
  if (values.unified_index?.trim()) return readResource(values, resources, undefined, catalogs);
  if (original.unified_index) return 'Indica el índice unificado del insumo.';
  if (values.identifier?.trim()) return 'Indica un índice unificado para asignar un Id manual.';
  const used = new Set(resources.map(resourceKey));
  for (let id = 1; id <= 99_999; id++) {
    const code = `IMP-${String(id).padStart(5, '0')}`;
    if (!used.has(code)) return {
      id: newId(), code, unified_index: null, name: values.name, unit: values.unit,
      kind: values.kind as Resource['kind'],
    };
  }
  return 'No quedan códigos disponibles para este insumo.';
}

export function resourceMutationBlock(data: Workspace, resourceId: string, action: 'edit' | 'delete'): string | undefined {
  if (!data.resources.some(({ id }) => id === resourceId)) return 'El insumo ya no existe.';
  for (const project of data.projects) {
    for (const budget of project.budgets) {
      const inApu = budget.analyses.some(({ components }) => components.some(({ resource_id }) => resource_id === resourceId));
      const hasPrice = budget.prices.some(({ resource_id }) => resource_id === resourceId);
      if (action === 'edit' && budget.status === 'closed' && (inApu || hasPrice || footerResourceIds(budget.footer).has(resourceId))) {
        return 'El insumo está usado en una revisión cerrada.';
      }
      if (action === 'delete' && inApu) return 'El insumo está usado en un APU.';
      if (action === 'delete' && hasPrice) return 'El insumo tiene un precio registrado en una revisión.';
      if (action === 'delete' && footerResourceIds(budget.footer).has(resourceId)) return 'El insumo está usado en un desagregado del pie.';
    }
  }
}

export function removeUnreferencedResource(data: Workspace, resourceId: string): string | undefined {
  const problem = resourceMutationBlock(data, resourceId, 'delete');
  if (problem) return problem;
  data.resources = data.resources.filter(({ id }) => id !== resourceId);
}
