import { useId, useMemo, useState } from 'react';
import type { OpenDialog } from './dialog';
import { amount, resourceKinds, type Budget, type EditBudget, type Id, type Mutate, type Project,
  type Resource, type Workspace } from './model';
import { resourceCodeColumns, splitResourceCode } from './resource-code';
import { priceField, readResource, resourceFields, setResourcePrice } from './resource-fields';
import type { ImportCandidate } from './resource-import';
import { ResourceImportDialog } from './resource-import-dialog';
import { columnsMatch, compareListedResources, resourceHasPrice, type ListedResource,
  type ResourceSortDirection, type ResourceSortKey } from './resource-list';
import { ResourceReplacementDialog } from './resource-replacement-dialog';
import { useResourceUsage } from './resource-usage';
import { prepareUnifiedIndexCatalogs } from './unified-indices';

interface ResourceCatalogProps {
  data: Workspace;
  budget?: Budget;
  project?: Project;
  usageBudget?: Budget;
  usageResources?: Resource[];
  subBudgetId?: Id;
  recalculationPending?: boolean;
  recalculate?: () => void;
  onImportResources: (rows: ImportCandidate[]) => void;
  onReplaceResource: (sourceId: Id, destinationId: Id, factor: string) => Promise<void>;
  editBudget: EditBudget;
  mutate: Mutate;
  open: OpenDialog;
}

function usageAmount(value: string | null | undefined) {
  return value === null ? <span className="provisional-amount" title="Dato pendiente">???</span> : amount(value);
}

export function ResourceCatalog({ data, budget, project, usageBudget, usageResources, subBudgetId,
  recalculationPending, onImportResources, onReplaceResource, editBudget, mutate, open }: ResourceCatalogProps) {
  const { resources } = data;
  const importOptionsId = useId();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [advanced, setAdvanced] = useState(true);
  const [pricedOnly, setPricedOnly] = useState(true);
  const [selectedId, setSelectedId] = useState<Id>();
  const [sort, setSort] = useState<{ column: ResourceSortKey; direction: ResourceSortDirection }>();
  const [showImportOptions, setShowImportOptions] = useState(false);
  const [importSource, setImportSource] = useState<'budget' | 'excel'>();
  const [replacementSourceId, setReplacementSourceId] = useState<Id>();
  const replacementSource = resources.find(({ id }) => id === replacementSourceId);
  const subBudget = budget?.sub_budgets.find(({ id }) => id === subBudgetId);
  const usage = useResourceUsage(usageBudget ?? budget, usageResources ?? resources, subBudget?.id);
  const usedResources = useMemo(() => new Set(budget?.analyses.flatMap(({ components }) =>
    components.map(({ resource_id }) => resource_id))), [budget?.analyses]);
  const prices = new Map(budget?.prices.map((price) => [price.resource_id, price.amount]));
  const protectedResources = new Set(data.projects.flatMap((item) => item.budgets
    .filter((entry) => entry.status === 'closed')
    .flatMap((entry) => entry.analyses.flatMap((analysis) => analysis.components.map((component) => component.resource_id)))));
  const shown = (value: string | null | undefined) => value === null ? '???' : amount(value);
  const rows = resources
    .filter((resource) => !budget || !pricedOnly || resourceHasPrice(prices.get(resource.id)))
    .map((resource) => {
      const codes = resourceCodeColumns(resource);
      const contribution = usage?.rows?.get(resource.id);
      const listed: ListedResource = {
        ...codes, name: resource.name, unit: resource.unit, kind: resourceKinds[resource.kind],
        quantity: contribution?.quantity, price: prices.get(resource.id), partial: contribution?.partial,
      };
      const cells = {
        index: codes.index, identifier: codes.identifier, name: resource.name, unit: resource.unit,
        kind: resourceKinds[resource.kind], quantity: shown(contribution?.quantity),
        price: amount(prices.get(resource.id)), unitPrice: amount(contribution?.unit_price ?? undefined),
        partial: shown(contribution?.partial),
      };
      return { resource, ...codes, listed, contribution, cells };
    })
    .filter((row) => columnsMatch(row.cells, filters, advanced));
  const visible = sort ? [...rows].sort((left, right) =>
    compareListedResources(left.listed, right.listed, sort.column, sort.direction)) : rows;
  const selected = visible.find(({ resource }) => resource.id === selectedId)?.resource;

  function saveResource(resource: Resource, catalogs = data.catalogs) {
    mutate((workspace) => {
      const entry = workspace.resources.find((item) => item.id === resource.id);
      if (entry) Object.assign(entry, resource);
      else workspace.resources.push(resource);
      workspace.catalogs = catalogs;
    });
  }

  function resourceEditor(current?: Resource) {
    open({
      title: current ? 'Editar insumo' : 'Nuevo insumo',
      fields: resourceFields(resources, current, data.catalogs),
      apply(values, selectedCatalogs) {
        const catalogs = prepareUnifiedIndexCatalogs(selectedCatalogs ?? data.catalogs);
        const resource = readResource(values, resources, current, catalogs);
        if (typeof resource === 'string') return resource;
        if (!current) setPricedOnly(false);
        setSelectedId(resource.id);
        saveResource(resource, catalogs);
      },
    });
  }

  function priceEditor(resource: Resource) {
    if (budget?.status !== 'draft') return;
    open({
      title: 'Precio del insumo', description: resource.name,
      fields: [priceField(budget.currency, prices.get(resource.id), budget.direct_administration)],
      apply: ({ amount: value }) => editBudget((current) => setResourcePrice(current, resource.id, value)),
    });
  }

  function changeIndex(resource: Resource) {
    open({
      title: 'Cambiar IU', description: resource.name,
      fields: [resourceFields(resources, resource, data.catalogs)[0]],
      apply(values, selectedCatalogs) {
        const catalogs = prepareUnifiedIndexCatalogs(selectedCatalogs ?? data.catalogs);
        const next = readResource({
          ...values, identifier: splitResourceCode(resource.code)?.identifier ?? '',
          name: resource.name, unit: resource.unit, kind: resource.kind,
        }, resources, resource, catalogs);
        if (typeof next === 'string') return next;
        saveResource(next, catalogs);
      },
    });
  }

  function sortRows() {
    const columns = [
      ['index', 'IU'], ['identifier', 'Id'], ['name', 'Descripción'], ['unit', 'Unidad'], ['kind', 'Tipo'],
      ...(subBudget ? [['quantity', 'Cantidad'], ['partial', 'Parcial']] : []), ['price', 'Precio'],
    ].map(([value, label]) => ({ value, label }));
    open({
      title: 'Ordenar insumos', action: 'Ordenar',
      fields: [
        { name: 'column', label: 'Columna', value: sort?.column ?? 'name', options: columns },
        { name: 'direction', label: 'Dirección', value: sort?.direction ?? 'asc', options: [
          { value: 'asc', label: 'Ascendente' }, { value: 'desc', label: 'Descendente' }] },
      ],
      apply: ({ column, direction }) => setSort({
        column: column as ResourceSortKey, direction: direction as ResourceSortDirection,
      }),
    });
  }

  const blocked = selected && protectedResources.has(selected.id);
  const currency = budget?.currency ?? '—'; const direct = Boolean(budget?.direct_administration);
  const filterFields: [string, string, string, boolean][] = [
    ['index', 'IU', 'IU', false],
    ['identifier', 'Id', 'Id', false],
    ['name', 'Descripción', 'Descripción', false],
    ['unit', 'Unidad', 'Unidad', false],
    ['kind', 'Tipo', 'Tipo', false],
    ...(subBudget ? [['quantity', 'Cantidad', 'Cantidad', true] as [string, string, string, boolean]] : []),
    ['price', direct ? 'Precio base sin IGV' : 'Precio',
      `${direct ? 'Precio base sin IGV' : 'Precio'} (${currency})`, true],
    ...(subBudget && direct ? [['unitPrice', 'Precio con IGV', `Precio con IGV (${currency})`, true] as [string, string, string, boolean]] : []),
    ...(subBudget ? [['partial', 'Parcial', `Parcial (${currency})`, true] as [string, string, string, boolean]] : []),
  ];
  const filtering = Object.values(filters).some((value) => value.trim());
  return (
    <section className="panel workspace-view resource-catalog">
      <header className="panel-title"><h2>Insumos</h2><span>{budget?.name ?? 'Catálogo general'}</span></header>
      <div className="resource-list-body">
      <aside className="resource-list-tools" aria-label="Herramientas del listado de insumos">
        <button className="primary" onClick={() => resourceEditor()}>Nuevo insumo</button>
        <button type="button" disabled={budget?.status !== 'draft'} aria-expanded={showImportOptions}
          aria-controls={importOptionsId} onClick={() => setShowImportOptions((value) => !value)}>
          Importar precios
        </button>
        <div className="resource-import-options" id={importOptionsId} hidden={!showImportOptions}
          role="group" aria-label="Origen de la importación">
          <button type="button" onClick={() => { setShowImportOptions(false); setImportSource('budget'); }}>Desde otro presupuesto</button>
          <button type="button" onClick={() => { setShowImportOptions(false); setImportSource('excel'); }}>Desde Excel</button>
        </div>
        <button type="button" onClick={sortRows}>Ordenar</button>
        <button type="button" disabled={!selected || blocked}
          title={blocked ? 'Usado en una revisión cerrada' : selected ? `Editar ${selected.name}` : 'Selecciona un insumo.'}
          aria-label={selected ? `Editar ${selected.name}` : 'Editar insumo'}
          onClick={() => selected && resourceEditor(selected)}>Editar insumo</button>
        <button type="button" disabled={!selected || blocked}
          title={blocked ? 'Usado en una revisión cerrada' : selected ? `Cambiar el índice unificado de ${selected.name}` : 'Selecciona un insumo.'}
          onClick={() => selected && changeIndex(selected)}>Cambiar IU</button>
        {budget && <button type="button" disabled={budget.status !== 'draft' || !selected || !usedResources.has(selected.id)}
          aria-label={selected ? `Reemplazar ${selected.name}` : 'Reemplazar insumo'}
          title={selected ? `Reemplazar ${selected.name}` : 'Selecciona un insumo.'}
          onClick={() => selected && setReplacementSourceId(selected.id)}>Reemplazar</button>}
      </aside>
      <div className="resource-list-main">
      <p className="resource-list-banner">
        {subBudget && <span>Consolidado · {subBudget.name}</span>}
        {budget && <label className="resource-list-option"><input type="checkbox" checked={pricedOnly}
          onChange={(event) => setPricedOnly(event.target.checked)} />Insumos con precio en este presupuesto</label>}
        <label className="resource-list-option"><input type="checkbox" checked={advanced}
          onChange={(event) => setAdvanced(event.target.checked)} />Utilizar búsqueda avanzada</label>
        {subBudget && budget?.analyses.some((analysis) => analysis.components.some((component) => component.sub_analysis_id)) &&
          <span>El desagregado puede diferir del presupuesto por el redondeo de subpartidas.</span>}
        {recalculationPending && <span className="provisional-amount">Recálculo pendiente</span>}
      </p>
      <div className="table-scroll">
        <table aria-label="Catálogo de insumos y precios">
          <thead>
            <tr className="resource-column-filters">
              {filterFields.map(([key, label]) => <th key={key}><input aria-label={`Filtrar ${label}`}
                value={filters[key] ?? ''} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))} /></th>)}
            </tr>
            <tr>
              {filterFields.map(([key, , header, numeric]) => <th key={key} className={numeric ? 'numeric' : undefined}>
                {key === 'index' ? <abbr title="Índice unificado">IU</abbr> : header}</th>)}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ resource, index, identifier, contribution }) => (
              <tr key={resource.id} className={resource.id === selected?.id ? 'selected' : undefined}
                aria-selected={resource.id === selected?.id} onClick={() => setSelectedId(resource.id)}>
                <td className="code">{index}</td><td className="code" title={resource.code}>{identifier}</td>
                <td>{resource.name}</td><td>{resource.unit}</td><td>{resourceKinds[resource.kind]}</td>
                {subBudget && <td className="numeric">{usageAmount(contribution?.quantity)}</td>}
                <td className="numeric" onDoubleClick={() => priceEditor(resource)}>{amount(prices.get(resource.id))}</td>
                {subBudget && budget?.direct_administration && <td className="numeric">{amount(contribution?.unit_price ?? undefined)}</td>}
                {subBudget && <td className="numeric">{usageAmount(contribution?.partial)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="empty">{filtering ? 'No hay coincidencias.' : pricedOnly && budget
          ? 'No hay insumos con precio en este presupuesto.' : 'Agrega los insumos que usarás en los APU.'}</p>}
        {subBudget && !usage && <p className="empty compact" role="status">Calculando el uso de insumos…</p>}
        {usage?.error && <p className="empty compact error-text" role="alert">No se pudo calcular el uso de insumos. {usage.error}</p>}
      </div>
      <p className="resource-list-footer">{selected?.name ?? 'Selecciona un insumo.'}</p>
      </div>
      </div>
      {replacementSource && budget?.status === 'draft' && (
        <ResourceReplacementDialog source={replacementSource} resources={resources} budget={budget} project={project}
          apply={onReplaceResource} close={() => setReplacementSourceId(undefined)} />
      )}
      {importSource && budget?.status === 'draft' && (
        <ResourceImportDialog source={importSource} target={budget} targetProject={project} projects={data.projects}
          resources={resources} apply={onImportResources} close={() => setImportSource(undefined)} />
      )}
    </section>
  );
}
