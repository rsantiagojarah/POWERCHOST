import type { Analysis, Component, Resource } from './model';

export const resourceKey = (resource: Resource) => resource.code.trim().toLocaleUpperCase('es');

export function analysisResourceCodes(analysis: Analysis, resources: readonly Resource[], exclude?: string): Set<string> {
  const ids = new Set(analysis.components.filter(component => component.id !== exclude).map(component => component.resource_id));
  return new Set(resources.filter(resource => ids.has(resource.id)).map(resourceKey));
}

export function repeatedResourceCodes(analysis: Analysis, resources: readonly Resource[]): string[] {
  const catalog = new Map(resources.map(resource => [resource.id, resource]));
  const seen = new Set<string>();
  const repeated = new Map<string, string>();
  for (const component of analysis.components) {
    const resource = catalog.get(component.resource_id);
    if (!resource) continue;
    const key = resourceKey(resource);
    if (seen.has(key)) repeated.set(key, resource.code);
    seen.add(key);
  }
  return [...repeated.values()];
}

function included(analysis: Analysis, resource: Resource, resources: readonly Resource[], exclude?: string): boolean {
  return analysis.components.some(component => component.id !== exclude && component.resource_id === resource.id) ||
    analysisResourceCodes(analysis, resources, exclude).has(resourceKey(resource));
}

const duplicateMessage = (resource: Resource) => `El insumo ${resource.code} ya está incluido en este APU.`;

export function appendUniqueResource(analysis: Analysis, resource: Resource, resources: readonly Resource[], id: string): string | undefined {
  if (included(analysis, resource, resources)) return duplicateMessage(resource);
  analysis.components.push({ id, resource_id: resource.id, mode: resource.kind === 'material' ? 'quantity' : 'crew', factor: '' });
}

export function updateUniqueResource(analysis: Analysis, resources: readonly Resource[], id: string,
  values: Pick<Component, 'resource_id' | 'mode' | 'factor'>): string | undefined {
  const component = analysis.components.find(item => item.id === id);
  if (!component) return 'El aporte ya no pertenece a este APU.';
  const resource = resources.find(item => item.id === values.resource_id);
  if (!resource) return 'El insumo seleccionado ya no está disponible.';
  // Existing duplicate rows remain editable until the user chooses how to correct them.
  if (component.resource_id !== resource.id && included(analysis, resource, resources, id)) return duplicateMessage(resource);
  Object.assign(component, values);
}
