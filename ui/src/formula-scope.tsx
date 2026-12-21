import { useEffect, useRef, useState } from 'react';
import { calculateBudget, describeError } from './bridge';
import { budgetForFooter } from './footer-data';
import { amount, type Budget, type BudgetTotals } from './model';
import type { Resource } from './model';
import type { FormulaEntry, FormulaDefinitions } from './planning-api';

export function nextCode(entries: FormulaEntry[]) {
  let n = 1;
  const codes = new Set(entries.map((e) => e.code?.trim()));
  while (codes.has(String(n).padStart(2, '0'))) n++;
  return String(n).padStart(2, '0');
}

export function loadCodes(data: FormulaDefinitions) {
  for (const entry of data.entries) {
    if (!entry.code) entry.code = nextCode(data.entries);
  }
  return data;
}

export function scopeIds({ definition: def }: FormulaEntry, budget: Budget) {
  return def.sub_budget_ids.length || def.explicit_scope ? def.sub_budget_ids : budget.sub_budgets.map(s => s.id);
}

export function FormulaTree({ entries, active, sub, budget, select, disabled }: {
  entries: FormulaEntry[]; active?: FormulaEntry; sub: string; budget: Budget;
  select: (id: string, sub: string) => void; disabled: boolean;
}) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const labels = new Map(budget.sub_budgets.map(s => [s.id, s.name]));
  return <ul className="fp-tree" aria-label="Fórmulas y subpresupuestos">
    {entries.map(entry => {
      const ids = scopeIds(entry, budget);
      const expanded = !collapsed.includes(entry.id);
      return <li key={entry.id}>
        <div className={active === entry ? 'fp-active' : undefined}>
          <button className="fp-expander" disabled={!ids.length} aria-expanded={expanded} aria-label={`Desplegar ${entry.code}`}
            onClick={() => setCollapsed(expanded ? [...collapsed, entry.id] : collapsed.filter(id => id !== entry.id))}>
            {ids.length ? (expanded ? '▾' : '▸') : '·'}</button>
          <button disabled={disabled} aria-pressed={active === entry && !sub} onClick={() => select(entry.id, '')}>
            <span className="code">{entry.code}</span> {entry.definition.name || 'Sin descripción'}</button>
          <small>{ids.length} {ids.length === 1 ? 'asignado' : 'asignados'}</small>
        </div>
        {expanded && ids.length > 0 && <ul>{ids.map(id => <li key={id}>
          <button disabled={disabled} aria-pressed={active === entry && sub === id} onClick={() => select(entry.id, id)}>
            └ {labels.get(id) ?? 'Subpresupuesto ausente'}</button></li>)}</ul>}
      </li>;
    })}
  </ul>;
}

type Cost = Pick<BudgetTotals, 'direct_cost' | 'total'> | { error: string };

export function ScopePicker({ entry, budget, resources, close }: {
  entry: FormulaEntry; budget: Budget; resources: Resource[]; close: (ids?: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = scopeIds(entry, budget);
  const all = budget.sub_budgets.map(s => s.id);
  const [checked, setChecked] = useState(initial);
  const [costs, setCosts] = useState<Map<string, Cost>>(new Map());
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    let active = true;
    async function load() {
      for (const sub of budget.sub_budgets) {
        if (!active) break;
        const totals = await calculateBudget(budgetForFooter(budget, sub.id), resources)
          .catch((e: unknown) => ({ error: describeError(e) }));
        if (active) setCosts(prev => new Map(prev).set(sub.id, totals));
      }
    }
    void load();
    return () => { active = false; node.close(); };
  }, [budget, resources]);
  return <dialog className="modal fp-scope" ref={dialog} aria-label="Insertar SubPpto" onCancel={() => close()}>
    <header className="panel-title"><h2>Insertar SubPpto · {entry.code} {entry.definition.name}</h2></header>
    <div className="dialog-body">
      <div className="fp-choices">
        <button onClick={() => setChecked(all)}>Seleccionar todos</button>
        <button onClick={() => setChecked([])}>Deseleccionar todos</button>
        <button onClick={() => setChecked(initial)}>Restaurar checks</button>
      </div>
      <div className="table-scroll"><table aria-label="Subpresupuestos disponibles">
        <thead><tr><th>Código</th><th>Descripción</th><th>Agregar</th><th>Costo directo ({budget.currency})</th>
          <th>Total ({budget.currency})</th></tr></thead>
        <tbody>{budget.sub_budgets.map(({ id, name }) => {
          const parts = /^(\d+(?:\.\d+)*)\s+(.+)$/u.exec(name);
          const totals = costs.get(id);
          return <tr key={id}><td className="code">{parts?.[1] ?? '—'}</td><td>{parts?.[2] ?? name}</td>
            <td><input type="checkbox" aria-label={`Agregar ${name}`} checked={checked.includes(id)}
              onChange={e => setChecked(e.target.checked ? [...checked, id] : checked.filter(i => i !== id))} /></td>
            {!totals ? <td colSpan={2}>Calculando…</td> : 'error' in totals ?
              <td className="error-text" colSpan={2}>{totals.error}</td> :
              <><td className="numeric">{amount(totals.direct_cost)}</td><td className="numeric">{amount(totals.total)}</td></>}
          </tr>;
        })}</tbody>
      </table></div>
    </div>
    <footer className="dialog-actions"><button onClick={() => close()}>Cancelar</button>
      <button className="primary" onClick={() => close(all.filter(id => checked.includes(id)))}>Aplicar</button></footer>
  </dialog>;
}
