import { useEffect, useMemo, useRef, useState } from 'react';
import { amount, type Budget, type BudgetTotals, type Resource } from './model';
import type { FooterBreakdownRow } from './footer-model';

const labels = { price: 'Buscar precio', analysis: 'Vincular análisis' };
export type Lookup = keyof typeof labels;
export type Choice = Pick<FooterBreakdownRow, 'kind' | 'code' | 'description' | 'unit' | 'resource_id' | 'analysis_id'>;
interface Option { key: string; value: Choice; price?: string }
interface Props {
  mode: Lookup; budget: Budget; resources: Resource[]; totals?: BudgetTotals;
  pending: Set<string>; replace?: string; accept: (entry: Choice) => void; cancel: () => void;
}

function choices({ budget, resources, totals, mode, pending }: Props): Option[] {
  if (mode === 'analysis') {
    const prices = new Map(totals?.analyses.map(a => [a.id, a.unit_price]));
    return budget.analyses.map(a => ({
      key: a.id, price: pending.has(a.id) || !a.components.length ? undefined : prices.get(a.id),
      value: { kind: 'analysis', code: a.own_code || String(a.code ?? ''), description: a.name, unit: a.unit, analysis_id: a.id },
    }));
  }
  const prices = new Map(budget.prices.map(p => [p.resource_id, p.amount]));
  return resources.filter(r => Boolean(prices.get(r.id)))
    .map(r => ({ key: r.id, price: prices.get(r.id),
      value: { kind: 'resource', code: r.code, description: r.name, unit: r.unit, resource_id: r.id } }));
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function FooterLookup(props: Props) {
  const { mode, budget, resources, totals, accept, cancel, replace } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [page, setPage] = useState(0);
  const all = useMemo(() => choices(props), [budget, mode, resources, totals, props.pending]);
  const filtered = all.filter(({ value }) => fold(value.code + ' ' + value.description).includes(fold(query)));
  const size = 50;
  const visible = filtered.slice(page * size, (page + 1) * size);
  const active = visible.find(item => item.key === selected) ?? visible[0];
  const heading = labels[mode];
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className="modal footer-lookup" ref={dialog} aria-label={heading}
    onCancel={cancel} onKeyDown={event => {
      if (event.target instanceof HTMLButtonElement) return;
      if (event.key === 'Enter' && active) { event.preventDefault(); accept(active.value); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const next = visible[visible.indexOf(active) + (event.key === 'ArrowDown' ? 1 : -1)];
        if (next) setSelected(next.key);
      }
    }}>
    <header className="panel-title"><h2>{heading}</h2><span>{budget.name}</span></header>
    <input autoFocus type="search" aria-label="Buscar por código o descripción" placeholder="Buscar por código o descripción"
      value={query} onChange={e => { setQuery(e.target.value); setSelected(''); setPage(0); }} />
    {replace && <p>Se vinculará el insumo elegido a la fila «{replace}». Se conservan sus cantidades.</p>}
    <div className="table-scroll">
      <table aria-label={heading}><thead><tr><th>Código</th><th>Descripción</th>
        <th>Unid.</th>
        <th className="numeric">{budget.direct_administration && mode !== 'analysis' ? 'Precio base' : 'Precio'} ({budget.currency})</th>
      </tr></thead>
      <tbody>{visible.map(item => <tr key={item.key} className={active === item ? 'selected' : ''}
        aria-selected={active === item} onClick={() => setSelected(item.key)} onDoubleClick={() => accept(item.value)}
        ref={row => { if (row && item === active) row.scrollIntoView({ block: 'nearest' }); }}>
        <td className="code">{item.value.code || '—'}</td><td>{item.value.description}</td>
        <td>{item.value.unit}</td>
        <td className="numeric">{item.price ? amount(item.price) : 'Pendiente'}</td>
      </tr>)}</tbody></table>
      {!visible.length && <p className="empty compact">{query ? 'Sin coincidencias.' : 'Sin registros disponibles para esta revisión.'}</p>}
    </div>
    <footer className="dialog-actions"><span>{filtered.length} registros</span>
      {filtered.length > size && <><button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
        <button disabled={(page + 1) * size >= filtered.length} onClick={() => setPage(page + 1)}>Siguiente</button></>}
      <button className="primary" disabled={!active} onClick={() => active && accept(active.value)}>{replace ? 'Vincular insumo' : 'Aceptar'}</button>
      <button onClick={cancel}>Cancelar</button>
    </footer>
  </dialog>;
}
