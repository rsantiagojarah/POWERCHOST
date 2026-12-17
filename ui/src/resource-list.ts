export type ResourceSortKey = 'index' | 'identifier' | 'name' | 'unit' | 'kind' | 'quantity' | 'price' | 'partial';
export type ResourceSortDirection = 'asc' | 'desc';

export interface ListedResource {
  index: string;
  identifier: string;
  name: string;
  unit: string;
  kind: string;
  quantity?: string | null;
  price?: string;
  partial?: string | null;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();

export function resourceHasPrice(amount: string | undefined): boolean {
  return Boolean(amount?.trim());
}

export function columnTextMatches(shown: string, query: string, advanced: boolean): boolean {
  const text = fold(query);
  if (!text) return true;
  const value = fold(shown);
  return advanced ? value.includes(text) : value.startsWith(text);
}

export function columnsMatch(cells: Readonly<Record<string, string>>, filters: Readonly<Record<string, string>>,
  advanced: boolean): boolean {
  return Object.entries(filters).every(([key, query]) => columnTextMatches(cells[key] ?? '', query, advanced));
}

function textOrder(left: string, right: string) {
  return left.localeCompare(right, 'es', { numeric: true, sensitivity: 'base' });
}

function numberOrder(left: string | null | undefined, right: string | null | undefined) {
  const parsed = (value: string | null | undefined) => {
    if (value == null || value.trim() === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const a = parsed(left);
  const b = parsed(right);
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return a - b;
}

export function compareListedResources(left: ListedResource, right: ListedResource, key: ResourceSortKey,
  direction: ResourceSortDirection): number {
  const numeric = key === 'quantity' || key === 'price' || key === 'partial';
  const order = numeric ? numberOrder(left[key], right[key]) : textOrder(left[key], right[key]);
  if (numeric && (left[key] == null || left[key] === '' || right[key] == null || right[key] === '') && order !== 0) return order;
  return direction === 'desc' ? -order : order;
}
