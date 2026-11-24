import type { Field } from './dialog';
import { newId, resourceKinds, type Budget, type Resource } from './model';
import { resolveResourceCode, splitResourceCode } from './resource-code';
import { unitChoices } from './units';

export function resourceFields(resources: readonly Resource[], current?: Resource): Field[] {
  return [
    { name: 'unified_index', label: 'Índice unificado', value: current?.unified_index, required: !current },
    { name: 'identifier', label: 'Id', value: splitResourceCode(current?.code ?? '')?.identifier, required: false },
    { name: 'name', label: 'Descripción', value: current?.name },
    { name: 'unit', label: 'Unidad', value: current?.unit,
      unitChoices: unitChoices(resources.map((resource) => resource.unit), current?.unit) },
    { name: 'kind', label: 'Tipo', value: current?.kind ?? 'material', options: Object.entries(resourceKinds)
      .map(([value, label]) => ({ value, label })) },
  ];
}

export function readResource(values: Record<string, string>, resources: Resource[], current?: Resource): Resource | string {
  const code = resolveResourceCode(values.unified_index?.trim() ?? '', values.identifier?.trim() ?? '', resources, current);
  if (typeof code === 'string') return code;
  const { name, unit } = values;
  const kind = values.kind as Resource['kind'];
  return { id: current?.id ?? newId(), name, unit, kind, ...code };
}

export function priceField(currency: string, value?: string): Field {
  return { name: 'amount', label: `Precio (${currency})`, value, decimals: 2, required: false };
}

export function setResourcePrice(budget: Budget, resourceId: string, amount: string) {
  const existing = budget.prices.find((price) => price.resource_id === resourceId);
  if (!amount) budget.prices = budget.prices.filter((price) => price.resource_id !== resourceId);
  else if (existing) existing.amount = amount;
  else budget.prices.push({ resource_id: resourceId, amount });
}
