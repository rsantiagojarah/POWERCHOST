import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { InlineDecimal } from './inline-decimal';
import { amount, resourceKinds, type Analysis, type AnalysisTotals, type Budget, type BudgetIssue,
  type Component, type Resource } from './model';
import './styles/apu-table.css';
import { repeatedResourceCodes } from './analysis-resources';

interface ApuComponentTableProps {
  analysis: Analysis;
  budget: Budget;
  resources: Resource[];
  totals?: AnalysisTotals;
  analysisTotals?: AnalysisTotals[];
  allIssues?: BudgetIssue[];
  issues?: BudgetIssue[];
  onFactor?: (component: Component, value: string) => void;
  onPrice?: (resource: Resource, value: string) => void;
  onEdit?: (component: Component) => void;
  onRemove?: (component: Component) => void;
  onOpenSubanalysis?: (id: string) => void;
  selection?: { componentId?: string; onChange: (component: Component) => void };
  scrollToLatest?: boolean;
}

function displayQuantity(value: string) {
  return amount(value, 4);
}

export function ApuComponentTable({ analysis, budget, resources, totals, analysisTotals, allIssues, issues, onFactor,
  onPrice, onEdit, onRemove, onOpenSubanalysis, selection, scrollToLatest }: ApuComponentTableProps) {
  const scroll = useRef<HTMLDivElement>(null);
  const [localSelection, setLocalSelection] = useState<{ budget: string; analysis: string; component: string }>();
  const selected = selection ? selection.componentId :
    localSelection?.budget === budget.id && localSelection.analysis === analysis.id ? localSelection.component : undefined;
  const catalog = new Map(resources.map((resource) => [resource.id, resource]));
  const prices = new Map(budget.prices.map((price) => [price.resource_id, price.amount]));
  const results = new Map(totals?.components.map((component) => [component.id, component]));
  const quantitiesWithoutPrice = new Map(issues?.filter((issue) => issue.kind === 'price')
    .map((issue) => [issue.component_id, issue.quantity]));
  const repeatedCodes = repeatedResourceCodes(analysis, resources);

  useEffect(() => {
    if (scrollToLatest && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [analysis.components.length, scrollToLatest]);

  function selectComponent(id: string) {
    if (selected === id) return;
    if (selection) {
      const component = analysis.components.find((entry) => entry.id === id);
      if (component) selection.onChange(component);
    } else setLocalSelection({ budget: budget.id, analysis: analysis.id, component: id });
  }

  function selectRow(id: string, target: EventTarget | null) {
    selectComponent(id);
    if (!(target instanceof Element) || !target.closest('button, input, select, textarea, a, [contenteditable]')) {
      scroll.current?.focus({ preventScroll: true });
    }
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !analysis.components.length) return;
    const current = analysis.components.findIndex(({ id }) => id === selected);
    if (event.key === 'Enter' && current >= 0 && analysis.components[current].sub_analysis_id && onOpenSubanalysis) {
      event.preventDefault(); onOpenSubanalysis(analysis.components[current].sub_analysis_id!); return;
    }
    let index: number;
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = analysis.components.length - 1;
    else if (event.key === 'ArrowDown') index = Math.min(analysis.components.length - 1, current + 1);
    else if (event.key === 'ArrowUp') index = Math.max(0, current - 1);
    else return;
    event.preventDefault();
    event.stopPropagation();
    selectComponent(analysis.components[index].id);
    scroll.current?.querySelectorAll<HTMLTableRowElement>('tbody tr')[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  return (
    <div ref={scroll} className="table-scroll apu-table-scroll" tabIndex={0} role="region"
      aria-label="Insumos del APU, usa las flechas para seleccionar filas" onKeyDown={keyboard}>
      {repeatedCodes.length > 0 && <p className="apu-pending apu-duplicate-notice" role="alert">
        Hay códigos repetidos en este APU: {repeatedCodes.join(', ')}. Revisa las filas repetidas.
      </p>}
      <table className="apu-component-grid" aria-label="Insumos del análisis de precios unitarios">
        <colgroup><col className="apu-code" /><col /><col className="apu-unit" /><col className="apu-crew" />
          <col className="apu-quantity" /><col className="apu-price" /><col className="apu-partial" />
          {onEdit && <col className="apu-row-actions" />}</colgroup>
        <thead><tr>
          <th scope="col">Código</th><th scope="col">Insumo</th><th scope="col">Unidad</th>
          <th scope="col" className="numeric">Cuadrilla</th><th scope="col" className="numeric">Cantidad</th>
          <th scope="col" className="numeric">{budget.direct_administration ? 'Precio con IGV' : 'Precio'} ({budget.currency})</th>
          <th scope="col" className="numeric">Parcial</th>
          {onEdit && <th scope="col">Acciones</th>}
        </tr></thead>
        <tbody>{analysis.components.map((component) => {
          const resource = catalog.get(component.resource_id);
          const child = budget.analyses.find(item => item.id === component.sub_analysis_id);
          const result = results.get(component.id);
          const childPrice = child && !allIssues?.some(issue => issue.analysis_id === child.id && issue.kind !== 'quantity')
            ? analysisTotals?.find(entry => entry.id === child.id)?.unit_price : undefined;
          const name = child?.name ?? resource?.name ?? 'Insumo no disponible';
          const crew = component.mode === 'crew';
          const percent = component.mode === 'percent_labor';
          const price = prices.get(component.resource_id) ?? '';
          const calculatedQuantity = result?.quantity ?? quantitiesWithoutPrice.get(component.id) ?? undefined;
          const factor = (label: string) => (
            <InlineDecimal label={`${label} de ${name}`} value={component.factor} allowEmpty
              onCommit={onFactor && ((value) => onFactor(component, value))}
              format={percent ? (value) => `${amount(value, 2)} %` : displayQuantity} />
          );
          return (
            <tr key={component.id} className={selected === component.id ? 'selected' : undefined} aria-selected={selected === component.id}
              onFocusCapture={() => selectComponent(component.id)} onPointerDown={(event) => {
                if (event.button === 0 && event.pointerType === 'mouse') selectRow(component.id, event.target);
              }} onClick={(event) => selectRow(component.id, event.target)}
              onDoubleClick={(event) => { if (component.sub_analysis_id && !(event.target as Element).closest('input,button'))
                onOpenSubanalysis?.(component.sub_analysis_id); }}>
              <td className="code" title={child ? 'Subpartida' : resource && `${resource.code} · ${resourceKinds[resource.kind]}`}>
                {child ? `SP ${child.code ?? ''}` : resource?.code ?? '—'}</td>
              <td title={child ? `${name} · doble clic para abrir` : name}>{name}</td><td title={percent ? '%MO' : child?.unit ?? resource?.unit}>{percent ? '%MO' : child?.unit ?? resource?.unit ?? '—'}</td>
              <td className="numeric">{crew ? factor('Cuadrilla') : '—'}</td>
              <td className="numeric" title={crew ? amount(calculatedQuantity, 4) : undefined}>{crew ? amount(calculatedQuantity, 4) : factor(percent ? 'Porcentaje' : 'Cantidad')}</td>
              <td className={`numeric${!percent && !child && !price ? ' apu-pending' : ''}`} title={percent ? amount(result?.unit_price) : undefined}>{percent || child ? amount(result?.unit_price ?? childPrice) : (
                <InlineDecimal label={budget.direct_administration ? `Precio base sin IGV de ${name}` : `Precio de ${name}`}
                  value={price} decimals={2} allowEmpty onCommit={onPrice && resource && ((value) => onPrice(resource, value))}
                  format={(value) => amount(budget.direct_administration ? result?.unit_price : value)} />
              )}</td>
              <td className="numeric" title={amount(result?.partial)}>{amount(result?.partial)}</td>
              {onEdit && <td className="table-actions">
                <button type="button" aria-label={`Editar aporte de ${name}`} onClick={() => onEdit(component)}>Editar</button>
                <button type="button" aria-label={`Quitar ${name}`} onClick={() => onRemove?.(component)}>Quitar</button>
              </td>}
            </tr>
          );
        })}</tbody>
      </table>
      {!analysis.components.length && <p className="empty compact">El análisis aún no tiene insumos.</p>}
    </div>
  );
}

function cents(value: string): bigint {
  const [integer, fraction = ''] = value.split('.');
  return BigInt(integer) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function moneyFromCents(value?: bigint): string {
  if (value === undefined) return '—';
  return amount(`${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`);
}

export function ApuCostSummary({ analysis, currency, resources, totals, issues }: {
  analysis: Analysis; currency: string; resources: Resource[]; totals?: AnalysisTotals; issues?: BudgetIssue[];
}) {
  const catalog = new Map(resources.map((resource) => [resource.id, resource.kind]));
  const results = new Map(totals?.components.map((component) => [component.id, component.partial]));
  const costs = new Map<Resource['kind'] | 'subanalysis', bigint>();
  for (const component of analysis.components) {
    const kind = component.sub_analysis_id ? 'subanalysis' : catalog.get(component.resource_id);
    const partial = results.get(component.id);
    if (kind && partial !== undefined) costs.set(kind, (costs.get(kind) ?? 0n) + cents(partial));
  }

  return (
    <aside className="apu-costs" aria-label="Resumen de costos">
      <h3>Resumen ({currency})</h3>
      <dl>
        {Object.entries(resourceKinds).map(([kind, label]) => (
          <div key={kind}><dt>{label}</dt><dd className="numeric">{moneyFromCents(costs.get(kind as Resource['kind']))}</dd></div>
        ))}
        {analysis.components.some(c => c.sub_analysis_id) && <div><dt>Subpartidas</dt>
          <dd className="numeric">{moneyFromCents(costs.get('subanalysis'))}</dd></div>}
        <div className="apu-cost-total"><dt>Precio unitario</dt><dd className="numeric">{amount(totals?.unit_price)}</dd></div>
      </dl>
      {issues?.length ? <p className="apu-pending">Cálculo parcial</p> : null}
    </aside>
  );
}
