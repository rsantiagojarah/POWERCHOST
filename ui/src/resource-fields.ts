import type { Field } from './dialog';
import { newId, resourceKinds, type Budget, type ProjectCatalogs, type Resource } from './model';
import { resolveResourceCode, splitResourceCode } from './resource-code';
import { prepareUnifiedIndexCatalogs, validateResourceIndex } from './unified-indices';
import { unitChoices } from './units';

export function resourceFields(resources: readonly Resource[], current?: Resource, catalogs?: ProjectCatalogs): Field[] {
  return [
    { name: 'unified_index', label: 'Índice unificado', value: current?.unified_index, required: !current,
      unifiedIndexLookup: catalogs ? { catalogs: prepareUnifiedIndexCatalogs(catalogs), resources,
        persistedIndex: current?.unified_index } : undefined },
    { name: 'identifier', label: 'Id', value: splitResourceCode(current?.code ?? '')?.identifier, required: false },
    { name: 'name', label: 'Descripción', value: current?.name },
    { name: 'unit', label: 'Unidad', value: current?.unit,
      unitChoices: unitChoices(resources.map((resource) => resource.unit), current?.unit) },
    { name: 'kind', label: 'Tipo', value: current?.kind ?? 'material', options: Object.entries(resourceKinds)
      .map(([value, label]) => ({ value, label })) },
  ];
}

export function readResource(values: Record<string, string>, resources: Resource[], current?: Resource,
  catalogs?: ProjectCatalogs): Resource | string {
  let index = values.unified_index?.trim() ?? '';
  if (catalogs && index && index !== current?.unified_index?.trim()) {
    const checked = validateResourceIndex(index, prepareUnifiedIndexCatalogs(catalogs));
    if (!/^\d{2}(?:-\d)?$/.test(checked)) return checked;
    index = checked;
  }
  const code = resolveResourceCode(index, values.identifier?.trim() ?? '', resources, current);
  if (typeof code === 'string') return code;
  const { name, unit } = values;
  const kind = values.kind as Resource['kind'];
  return { id: current?.id ?? newId(), name, unit, kind, ...code };
}

export function priceField(currency: string, value?: string, directAdministration = false): Field {
  const label = directAdministration ? `Precio base sin IGV (${currency})` : `Precio (${currency})`;
  return { name: 'amount', label, value, decimals: 2, required: false };
}

export function setResourcePrice(budget: Budget, resourceId: string, amount: string) {
  const existing = budget.prices.find((price) => price.resource_id === resourceId);
  if (!amount) budget.prices = budget.prices.filter((price) => price.resource_id !== resourceId);
  else if (existing) existing.amount = amount;
  else budget.prices.push({ resource_id: resourceId, amount });
}
