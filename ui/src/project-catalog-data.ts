/// <reference types="vite/client" />

import ubigeos from './data/ubigeos-peru.tsv?raw';
import type { Project, ProjectCatalogs, ProjectCurrency, ProjectLocation } from './model';

const defaultCurrencies: ProjectCurrency[] = [
  { code: 'PEN', symbol: 'S/', name: 'Soles' },
  { code: 'USD', symbol: 'US$', name: 'Dólares estadounidenses' },
];

const officialLocations: ProjectLocation[] = ubigeos.trim().split('\n').filter(Boolean).map((line) => {
  const [code, department, province, district] = line.trimEnd().split('\t');
  return { id: `inei-${code}`, code, district, province, department };
});

export function prepareProjectCatalogs(catalogs?: ProjectCatalogs): ProjectCatalogs {
  const locations = catalogs?.locations ?? [];
  const codes = new Set(locations.map(({ code }) => code));
  return {
    ...catalogs,
    clients: catalogs?.clients ?? [],
    locations: catalogs?.locations_seeded ? locations : [...locations, ...officialLocations.filter(({ code }) => !codes.has(code))],
    locations_seeded: true,
    currencies: projectCurrencies(catalogs),
  };
}

export function projectCurrencies(catalogs?: ProjectCatalogs): ProjectCurrency[] {
  const entries = catalogs?.currencies ?? [];
  return [...defaultCurrencies.filter(({ code }) => !entries.some((entry) => entry.code === code)), ...entries];
}

export function projectCurrencyOptions(catalogs: ProjectCatalogs | undefined, selected: string) {
  const entries = projectCurrencies(catalogs);
  const options = entries.map(({ code, symbol, name }) => ({ value: code, label: `${name} (${symbol})` }));
  if (!options.some(({ value }) => value === selected)) options.push({ value: selected, label: selected });
  return options;
}

export function protectedProjectReferences(projects: Project[]) {
  const clients = new Set<string>();
  const locations = new Set<string>();
  const currencies = new Set(defaultCurrencies.map(({ code }) => code));
  for (const { settings, budgets } of projects) {
    if (settings?.client_id) clients.add(settings.client_id);
    if (settings?.location_id) locations.add(settings.location_id);
    if (settings?.default_currency) currencies.add(settings.default_currency);
    for (const budget of budgets) currencies.add(budget.currency);
  }
  return { clients, locations, currencies };
}

export function projectLocationLabel(location?: ProjectLocation) {
  return location ? [location.district, location.province, location.department].join(', ') : '';
}

export function updateCatalogLabels(projects: Project[], catalogs: ProjectCatalogs) {
  const clients = new Map(catalogs.clients.map((client) => [client.id, client.name]));
  const locations = new Map(catalogs.locations.map((location) => [location.id, location]));
  for (const project of projects) {
    const client = clients.get(project.settings?.client_id ?? '');
    const location = locations.get(project.settings?.location_id ?? '');
    if (client) project.client = client;
    if (location) project.location = projectLocationLabel(location);
  }
}
