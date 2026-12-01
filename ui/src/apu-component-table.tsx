import { useEffect, useRef } from 'react';
import { InlineDecimal } from './inline-decimal';
import { amount, resourceKinds, type Analysis, type AnalysisTotals, type Budget, type BudgetIssue,
  type Component, type Resource } from './model';

interface ApuComponentTableProps {
  analysis: Analysis;
  budget: Budget;
  resources: Resource[];
  totals?: AnalysisTotals;
  issues?: BudgetIssue[];
  onFactor?: (component: Component, value: string) => void;
  onPrice?: (resource: Resource, value: string) => void;
  onEdit?: (component: Component) => void;
  onRemove?: (component: Component) => void;
  scrollToLatest?: boolean;
}

function displayQuantity(value: string) {
  return amount(value, 4);
}

export function ApuComponentTable({ analysis, budget, resources, totals, issues, onFactor,
  onPrice, onEdit, onRemove, scrollToLatest }: ApuComponentTableProps) {
  const scroll = useRef<HTMLDivElement>(null);
  const catalog = new Map(resources.map((resource) => [resource.id, resource]));
  const prices = new Map(budget.prices.map((price) => [price.resource_id, price.amount]));
  const results = new Map(totals?.components.map((component) => [component.id, component]));
  const quantitiesWithoutPrice = new Map(issues?.filter((issue) => issue.kind === 'price')
    .map((issue) => [issue.component_id, issue.quantity]));

  useEffect(() => {
    if (scrollToLatest && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [analysis.components.length, scrollToLatest]);

  return (
    <div ref={scroll} className="table-scroll apu-table-scroll">
      <table aria-label="Insumos del análisis de precios unitarios">
        <thead><tr>
          <th scope="col">Código</th><th scope="col">Insumo</th><th scope="col">Unidad</th>
          <th scope="col" className="numeric">Cuadrilla</th><th scope="col" className="numeric">Cantidad</th>
          <th scope="col" className="numeric">{budget.direct_administration ? 'Precio con IGV' : 'Precio'} ({budget.currency})</th>
          <th scope="col" className="numeric">Parcial</th>
          {onEdit && <th scope="col">Acciones</th>}
        </tr></thead>
        <tbody>{analysis.components.map((component) => {
          const resource = catalog.get(component.resource_id);
          const result = results.get(component.id);
          const name = resource?.name ?? 'Insumo no disponible';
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
            <tr key={component.id}>
              <td className="code" title={resource && resourceKinds[resource.kind]}>{resource?.code ?? '—'}</td>
              <td>{name}</td><td>{percent ? '%MO' : resource?.unit ?? '—'}</td>
              <td className="numeric">{crew ? factor('Cuadrilla') : '—'}</td>
              <td className="numeric">{crew ? amount(calculatedQuantity, 4) : factor(percent ? 'Porcentaje' : 'Cantidad')}</td>
              <td className={`numeric${!percent && !price ? ' apu-pending' : ''}`}>{percent ? amount(result?.unit_price) : (
                <InlineDecimal label={budget.direct_administration ? `Precio base sin IGV de ${name}` : `Precio de ${name}`}
                  value={price} decimals={2} allowEmpty onCommit={onPrice && resource && ((value) => onPrice(resource, value))}
                  format={(value) => amount(budget.direct_administration ? result?.unit_price : value)} />
              )}</td>
              <td className="numeric">{amount(result?.partial)}</td>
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
  const costs = new Map<Resource['kind'], bigint>();
  for (const component of analysis.components) {
    const kind = catalog.get(component.resource_id);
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
        <div className="apu-cost-total"><dt>Precio unitario</dt><dd className="numeric">{amount(totals?.unit_price)}</dd></div>
      </dl>
      {issues?.length ? <p className="apu-pending">Cálculo parcial</p> : null}
    </aside>
  );
}
