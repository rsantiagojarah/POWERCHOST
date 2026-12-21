import { newId, type Budget, type Resource } from './model';
import { splitResourceCode } from './resource-code';
import { footerResourceIds } from './footer-model';

export type ImportMode = 'missing' | 'all' | 'selected';

export interface ExcelImportRow {
  row: number;
  name: string;
  unit: string;
  kind: Resource['kind'];
  amount: string | null;
  unified_index: string | null;
}

export interface ImportIssue {
  row: number;
  message: string;
}

export interface ImportCandidate {
  id: string;
  resource: Resource;
  current?: string;
  incoming?: string;
  isNew: boolean;
  row?: number;
}

export interface ImportPreview {
  candidates: ImportCandidate[];
  issues: ImportIssue[];
}

function priceKey(value?: string) {
  if (value === undefined) return undefined;
  const [whole, fraction] = value.split('.');
  return (whole.replace(/^0+(?=\d)/, '') || '0') + '.' + (fraction ?? '').padEnd(2, '0');
}

function pricesByResource(budget: Budget) {
  return new Map(budget.prices.map(({ resource_id, amount }) => [resource_id, amount]));
}

function resourceScope(budget: Budget) {
  const ids = footerResourceIds(budget.footer);
  for (const { resource_id } of budget.prices) ids.add(resource_id);
  for (const { components } of budget.analyses) {
    for (const { resource_id } of components) ids.add(resource_id);
  }
  return ids;
}

export function previewBudgetImport(source: Budget, target: Budget, resources: Resource[]): ImportPreview {
  if (source.id === target.id) throw new Error('Elige otro presupuesto como origen.');
  if (source.currency !== target.currency) throw new Error('Elige un presupuesto con la misma moneda.');
  const prices = pricesByResource(target);
  const scope = resourceScope(target);
  const catalog = new Map(resources.map((resource) => [resource.id, resource]));
  const candidates: ImportCandidate[] = [];
  for (const { resource_id: id, amount: incoming } of source.prices) {
    const resource = catalog.get(id);
    const current = prices.get(id);
    if (resource && scope.has(id) && incoming && priceKey(current) !== priceKey(incoming)) {
      candidates.push({ id, resource, current, incoming, isNew: false });
    }
  }
  return { candidates, issues: [] };
}

function normalize(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

function descriptionKey({ name, unit, kind }: Pick<Resource, 'name' | 'unit' | 'kind'>) {
  return JSON.stringify([normalize(name), normalize(unit), kind]);
}

function normalizeIndex(index?: string | null) {
  const value = index?.trim();
  return value ? value.padStart(2, '0') : null;
}

function resourceIndex(resource: Resource) {
  return normalizeIndex(resource.unified_index) ?? splitResourceCode(resource.code)?.index ?? null;
}

function matchesIndex(resource: Resource, index: string | null) {
  return index === null || resourceIndex(resource) === index;
}

function append<K, V>(groups: Map<K, V[]>, key: K, value: V) {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
}

function catalogByDescription(resources: Resource[]) {
  const groups = new Map<string, Resource[]>();
  for (const resource of resources) append(groups, descriptionKey(resource), resource);
  return groups;
}

function codeAllocator(resources: Resource[]) {
  const reserved = new Set(resources.map(({ code }) => code.toUpperCase()));
  const next = new Map<string, number>();
  return (index: string | null) => {
    const prefix = index ?? 'IMP';
    for (let id = next.get(prefix) ?? 1; id <= 99_999; id++) {
      const code = prefix + '-' + String(id).padStart(5, '0');
      if (reserved.has(code)) continue;
      reserved.add(code);
      next.set(prefix, id + 1);
      return code;
    }
    next.set(prefix, 100_000);
    return undefined;
  };
}

function resolveRepeated(rows: ExcelImportRow[], issues: ImportIssue[]) {
  const priced = rows.filter(({ amount }) => amount !== null);
  if (new Set(priced.map(({ amount }) => priceKey(amount ?? undefined))).size <= 1) return priced[0] ?? rows[0];
  for (const { row } of rows) issues.push({ row, message: 'El mismo insumo aparece con precios distintos.' });
  return undefined;
}

export function previewExcelImport(rows: ExcelImportRow[], target: Budget, resources: Resource[]): ImportPreview {
  const catalog = catalogByDescription(resources);
  const prices = pricesByResource(target);
  const allocateCode = codeAllocator(resources);
  const candidates: ImportCandidate[] = [];
  const issues: ImportIssue[] = [];
  const byDescription = new Map<string, ExcelImportRow[]>();
  for (const row of rows) append(byDescription, descriptionKey(row), row);

  for (const [description, similarRows] of byDescription) {
    const similarResources = catalog.get(description) ?? [];
    const resourcesByIndex = new Map<string | null, Resource[]>();
    for (const resource of similarResources) append(resourcesByIndex, resourceIndex(resource), resource);
    const existing = new Map<Resource, ExcelImportRow[]>();
    const additions = new Map<string | null, ExcelImportRow[]>();
    const withoutIndex: ExcelImportRow[] = [];
    for (const row of similarRows) {
      const index = normalizeIndex(row.unified_index);
      if (index === null) {
        withoutIndex.push(row);
        continue;
      }
      const matches = resourcesByIndex.get(index) ?? [];
      if (matches.length > 1) issues.push({ row: row.row, message: 'Coincide con varios insumos del catálogo.' });
      else if (matches.length === 1) append(existing, matches[0], row);
      else append(additions, index, row);
    }

    if (withoutIndex.length > 0) {
      if (similarResources.length + additions.size > 1) {
        for (const { row } of withoutIndex) issues.push({ row, message: 'Falta el IU para distinguir este insumo.' });
      } else if (similarResources.length === 1) {
        for (const row of withoutIndex) append(existing, similarResources[0], row);
      } else {
        const group = additions.values().next().value;
        if (group) {
          for (const row of withoutIndex) group.push(row);
        } else additions.set(null, withoutIndex);
      }
    }

    for (const [resource, group] of existing) {
      const match = resolveRepeated(group, issues);
      const current = prices.get(resource.id);
      if (match?.amount != null && priceKey(current) !== priceKey(match.amount)) {
        candidates.push({ id: resource.id, resource, current, incoming: match.amount, isNew: false, row: match.row });
      }
    }

    for (const [index, group] of additions) {
      const match = resolveRepeated(group, issues);
      if (!match) continue;
      const code = allocateCode(index);
      if (code === undefined) {
        issues.push({ row: match.row, message: 'No quedan códigos disponibles para este insumo.' });
        continue;
      }
      const id = newId();
      const resource: Resource = {
        id, code, name: match.name.trim(), unit: match.unit.trim(), kind: match.kind, unified_index: index,
      };
      candidates.push({ id, resource, incoming: match.amount ?? undefined, isNew: true, row: match.row });
    }
  }
  candidates.sort((left, right) => (left.row ?? 0) - (right.row ?? 0));
  issues.sort((left, right) => left.row - right.row);
  return { candidates, issues };
}

export function selectImportCandidates(candidates: ImportCandidate[], mode: ImportMode, selected: ReadonlySet<string>) {
  if (mode === 'all') return candidates;
  if (mode === 'selected') return candidates.filter(({ id }) => selected.has(id));
  return candidates.filter(({ current }) => current === undefined);
}

export function applyResourceImport(target: Budget, resources: Resource[], selected: ImportCandidate[]): void {
  if (target.status !== 'draft') throw new Error('Selecciona una revisión en borrador.');
  const prices = new Map(target.prices.map((price) => [price.resource_id, price]));
  const scope = resourceScope(target);
  const catalog = new Map(resources.map((resource) => [resource.id, resource]));
  const descriptions = catalogByDescription(resources);
  const codes = new Set(resources.map(({ code }) => code.toUpperCase()));
  const selectedIds = new Set<string>();
  const stale = 'Los insumos o precios cambiaron. Vuelve a generar la vista previa.';

  for (const { id, resource, current, isNew, row } of selected) {
    if (id !== resource.id || selectedIds.has(id) || priceKey(prices.get(id)?.amount) !== priceKey(current)) {
      throw new Error(stale);
    }
    selectedIds.add(id);
    const live = catalog.get(id);
    const description = descriptionKey(resource);
    const index = resourceIndex(resource);
    if (isNew) {
      const matches = descriptions.get(description)?.some((entry) => matchesIndex(entry, index));
      const normalizedCode = resource.code.toUpperCase();
      if (live || codes.has(normalizedCode) || matches) throw new Error(stale);
      codes.add(normalizedCode);
      append(descriptions, description, resource);
    } else if (!live || live.code !== resource.code || descriptionKey(live) !== description ||
      resourceIndex(live) !== index || (row === undefined && !scope.has(id))) {
      throw new Error(stale);
    }
  }

  for (const { id, resource, incoming, isNew } of selected) {
    if (isNew) resources.push({ ...resource });
    if (incoming === undefined) continue;
    const price = prices.get(id);
    if (price) price.amount = incoming;
    else target.prices.push({ resource_id: id, amount: incoming });
  }
}
