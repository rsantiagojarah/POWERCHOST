import { useId, useMemo, useState } from 'react';
import type { OpenDialog } from './dialog';
import { amount, resourceKinds, type Budget, type BudgetTotals, type EditBudget, type Id,
  type Mutate, type Project, type Resource, type Workspace } from './model';
import { resourceCodeColumns } from './resource-code';
import { priceField, readResource, resourceFields, setResourcePrice } from './resource-fields';
import type { ImportCandidate } from './resource-import';
import { ResourceImportDialog } from './resource-import-dialog';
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
  recalculationPending, recalculate, onImportResources, onReplaceResource, editBudget, mutate, open }: ResourceCatalogProps) {
  const { resources } = data;
  const importOptionsId = useId();
  const [query, setQuery] = useState('');
  const [showImportOptions, setShowImportOptions] = useState(false);
  const [importSource, setImportSource] = useState<'budget' | 'excel'>();
  const [replacementSourceId, setReplacementSourceId] = useState<Id>();
  const replacementSource = resources.find(({ id }) => id === replacementSourceId);
  const subBudget = budget?.sub_budgets.find(({ id }) => id === subBudgetId);
  const usage = useResourceUsage(usageBudget ?? budget, usageResources ?? resources, subBudget?.id);
  const usedResources = useMemo(() => new Set(budget?.analyses.flatMap(({ components }) =>
    components.map(({ resource_id }) => resource_id))), [budget?.analyses]);
  const normalized = query.trim().toLocaleLowerCase('es');
  const visible = resources
    .filter((resource) => `${resource.code} ${resource.name}`.toLocaleLowerCase('es').includes(normalized))
    .map((resource) => ({ resource, ...resourceCodeColumns(resource) }));
  const prices = new Map(budget?.prices.map((price) => [price.resource_id, price.amount]));
  const protectedResources = new Set(data.projects.flatMap((project) => project.budgets
    .filter((item) => item.status === 'closed')
    .flatMap((item) => item.analyses.flatMap((analysis) => analysis.components.map((component) => component.resource_id)))));

  function resourceEditor(current?: Resource) {
    open({
      title: current ? 'Editar insumo' : 'Nuevo insumo',
      fields: resourceFields(resources, current, data.catalogs),
      apply(values, selectedCatalogs) {
        const catalogs = prepareUnifiedIndexCatalogs(selectedCatalogs ?? data.catalogs);
        const resource = readResource(values, resources, current, catalogs);
        if (typeof resource === 'string') return resource;
        mutate((workspace) => {
          const entry = workspace.resources.find((item) => item.id === resource.id);
          if (entry) Object.assign(entry, resource);
          else workspace.resources.push(resource);
          workspace.catalogs = catalogs;
        });
      },
    });
  }

  function priceEditor(resource: Resource) {
    if (budget?.status !== 'draft') return;
    open({
      title: 'Precio del insumo', description: resource.name,
      fields: [priceField(budget.currency, prices.get(resource.id), budget.direct_administration)],
      apply: ({ amount }) => editBudget((current) => setResourcePrice(current, resource.id, amount)),
    });
  }

  function openImport(source: 'budget' | 'excel') {
    setShowImportOptions(false);
    setImportSource(source);
  }

  return (
    <section className="panel workspace-view">
      <header className="panel-title"><h2>Insumos</h2><span>{budget?.name ?? 'Catálogo general'}</span></header>
      <div className="view-tools">
        <button className="primary" onClick={() => resourceEditor()}>Nuevo insumo</button>
        <button type="button" disabled={budget?.status !== 'draft'} aria-expanded={showImportOptions}
          aria-controls={importOptionsId} onClick={() => setShowImportOptions((open) => !open)}>
          Importar precios
        </button>
        <div className="resource-import-options" id={importOptionsId} hidden={!showImportOptions}
          role="group" aria-label="Origen de la importación">
          <button type="button" onClick={() => openImport('budget')}>Desde otro presupuesto</button>
          <button type="button" onClick={() => openImport('excel')}>Desde Excel</button>
        </div>
        <input type="search" placeholder="Buscar por código o descripción" aria-label="Buscar insumos"
          value={query} onChange={(event) => setQuery(event.target.value)} />
        {budget && recalculate && <button type="button" title="F5" onClick={recalculate}>Recalcular todo</button>}
        {subBudget && <span>Consolidado · {subBudget.name}</span>}
        {subBudget && budget?.analyses.some(a => a.components.some(c => c.sub_analysis_id)) &&
          <span>El desagregado puede diferir del presupuesto por el redondeo de subpartidas.</span>}
        {recalculationPending && <span className="provisional-amount">Recálculo pendiente</span>}
      </div>
      <div className="table-scroll">
        <table aria-label="Catálogo de insumos y precios">
          <thead><tr><th><abbr title="Índice unificado">IU</abbr></th><th>Id</th><th>Descripción</th><th>Unidad</th>
            <th>Tipo</th>{subBudget && <th className="numeric">Cantidad</th>}
            <th className="numeric">{budget?.direct_administration ? 'Precio base sin IGV' : 'Precio'} ({budget?.currency ?? '—'})</th>
            {subBudget && budget?.direct_administration && <th className="numeric">Precio con IGV ({budget.currency})</th>}
            {subBudget && <th className="numeric">Parcial ({budget?.currency})</th>}<th>Acciones</th></tr></thead>
          <tbody>
            {visible.map(({ resource, index, identifier }) => {
              const contribution = usage?.rows?.get(resource.id);
              return (
                <tr key={resource.id}>
                  <td className="code">{index}</td><td className="code" title={resource.code}>{identifier}</td>
                  <td>{resource.name}</td><td>{resource.unit}</td><td>{resourceKinds[resource.kind]}</td>
                  {subBudget && <td className="numeric">{usageAmount(contribution?.quantity)}</td>}
                  <td className="numeric" onDoubleClick={() => priceEditor(resource)}>{amount(prices.get(resource.id))}</td>
                  {subBudget && budget?.direct_administration && <td className="numeric">{amount(contribution?.unit_price ?? undefined)}</td>}
                  {subBudget && <td className="numeric">{usageAmount(contribution?.partial)}</td>}
                  <td className="table-actions">
                    <button disabled={protectedResources.has(resource.id)}
                      title={protectedResources.has(resource.id) ? 'Usado en una revisión cerrada' : undefined}
                      onClick={() => resourceEditor(resource)} aria-label={`Editar ${resource.name}`}>Editar</button>
                    <button disabled={budget?.status !== 'draft'} onClick={() => priceEditor(resource)}
                      aria-label={`Precio de ${resource.name}`}>Precio</button>
                    {budget && <button type="button" disabled={budget.status !== 'draft' || !usedResources.has(resource.id)}
                      onClick={() => setReplacementSourceId(resource.id)}
                      aria-label={`Reemplazar ${resource.name}`}>Reemplazar</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="empty">{query ? 'No hay coincidencias.' : 'Agrega los insumos que usarás en los APU.'}</p>}
        {subBudget && !usage && <p className="empty compact" role="status">Calculando el uso de insumos…</p>}
        {usage?.error && <p className="empty compact error-text" role="alert">No se pudo calcular el uso de insumos. {usage.error}</p>}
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

export function CostSummary({ budget, totals, editBudget, open }: {
  budget: Budget;
  totals?: BudgetTotals;
  editBudget: EditBudget;
  open: OpenDialog;
}) {
  const concepts: [string, string | undefined, string | undefined][] = [
    ['Costo directo', undefined, totals?.direct_cost],
    ['Gastos generales', budget.footer.overhead_percent, totals?.overhead],
    ['Utilidad', budget.footer.profit_percent, totals?.profit],
    ['Subtotal', undefined, totals?.subtotal],
    [budget.direct_administration ? 'IGV incluido en los insumos' : 'Impuesto', budget.footer.tax_percent,
      budget.direct_administration ? undefined : totals?.tax],
    ['Total del presupuesto', undefined, totals?.total],
  ];

  function editFooter() {
    open({
      title: 'Editar pie de presupuesto',
      fields: [
        { name: 'overhead_percent', label: 'Gastos generales (%)', value: budget.footer.overhead_percent, decimals: 6 },
        { name: 'profit_percent', label: 'Utilidad (%)', value: budget.footer.profit_percent, decimals: 6 },
        { name: 'tax_percent', label: budget.direct_administration ? 'IGV de insumos (%)' : 'Impuesto (%)',
          value: budget.footer.tax_percent, decimals: 6 },
      ],
      apply: ({ overhead_percent, profit_percent, tax_percent }) => editBudget((current) => {
        current.footer = { overhead_percent, profit_percent, tax_percent };
      }),
    });
  }

  return (
    <section className="panel workspace-view">
      <header className="panel-title"><h2>Pie de presupuesto</h2><span>{budget.name}</span></header>
      <div className="view-tools"><button disabled={budget.status === 'closed'} onClick={editFooter}>Editar porcentajes</button></div>
      <div className="table-scroll footer-table">
        <table aria-label="Conceptos del pie de presupuesto">
          <thead><tr><th>Concepto</th><th className="numeric">Tasa</th><th className="numeric">Importe ({budget.currency})</th></tr></thead>
          <tbody>{concepts.map(([label, rate, total]) => (
            <tr key={label}><th scope="row">{label}</th><td className="numeric">{rate === undefined ? '—' : `${amount(rate, 0)} %`}</td>
              <td className="numeric">{amount(total)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
