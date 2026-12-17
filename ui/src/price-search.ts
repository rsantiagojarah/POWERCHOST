import type { Budget, Project, ProjectCatalogs, Resource } from './model';

export interface PriceQuery {
  mode: 'code' | 'description';
  code: string;
  description: string;
  unit: string;
  advanced: boolean;
}

export interface PriceHit {
  key: string;
  resourceId: string;
  code: string;
  name: string;
  unit: string;
  amount: string;
  currency: string;
  igv: string;
  budgetCode: string;
  budgetName: string;
  year: string;
  month: string;
  place: string;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();

export function pricePlace(project: Project, catalogs?: ProjectCatalogs): string {
  const locality = project.settings?.locality?.trim();
  if (locality) return locality;
  const location = catalogs?.locations.find(item => item.id === project.settings?.location_id);
  if (location) return [location.district, location.province, location.department].filter(Boolean).join(', ');
  return project.location.trim() || '—';
}

function costParts(date?: string | null) {
  const match = /^(\d{4})-(\d{2})/.exec(date ?? '');
  return { year: match?.[1] ?? '—', month: match?.[2] ?? '—' };
}

function matches(resource: Resource, query: PriceQuery): boolean {
  if (query.mode === 'code') {
    const code = fold(query.code);
    if (!code) return false;
    const value = fold(resource.code);
    return query.advanced ? value.includes(code) : value.startsWith(code);
  }
  const description = fold(query.description);
  const unit = fold(query.unit);
  if (!description && !(query.advanced && unit)) return false;
  const name = fold(resource.name);
  const nameMatches = !description || (query.advanced ? name.includes(description) : name.startsWith(description));
  if (!nameMatches) return false;
  if (!unit) return true;
  const resourceUnit = fold(resource.unit);
  return query.advanced ? resourceUnit.includes(unit) : resourceUnit === unit;
}

export function searchPrices(projects: readonly Project[], resources: readonly Resource[],
  catalogs: ProjectCatalogs | undefined, query: PriceQuery): PriceHit[] {
  const byId = new Map(resources.map(resource => [resource.id, resource]));
  const hits: PriceHit[] = [];
  for (const project of projects) for (const budget of project.budgets) for (const price of budget.prices) {
    const resource = byId.get(price.resource_id);
    if (!resource || !price.amount || !matches(resource, query)) continue;
    const date = costParts(project.settings?.cost_date);
    hits.push({
      key: `${project.id}:${budget.id}:${resource.id}`, resourceId: resource.id, code: resource.code,
      name: resource.name, unit: resource.unit, amount: price.amount, currency: budget.currency,
      igv: budget.direct_administration ? 'Sin IGV' : 'Con IGV', budgetCode: '—',
      budgetName: `${project.name} · ${budget.name}`, ...date, place: pricePlace(project, catalogs),
    });
  }
  return hits.sort((left, right) => left.code.localeCompare(right.code, 'es')
    || right.year.localeCompare(left.year) || left.budgetName.localeCompare(right.budgetName, 'es'));
}

export function pricesForSearch(projects: readonly Project[], budget: Budget): Project[] {
  return projects.map(project => ({
    ...project, budgets: project.budgets.map(item => item.id === budget.id ? budget : item),
  }));
}
