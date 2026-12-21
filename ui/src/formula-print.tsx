import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Budget, Project } from './model';
import type { FormulaEntry, FormulaResult } from './planning-api';
import { scopeIds } from './formula-scope';

export function FormulaPrint({ kind, entry, result, budget, project, names, close }: {
  kind: 'fórmula' | 'agrupamiento'; entry: FormulaEntry; result: FormulaResult; project?: Project;
  budget: Budget; names: Record<string, string>; close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const title = kind === 'fórmula' ? 'Fórmula polinómica' : 'Agrupamiento preliminar';
  const ids = scopeIds(entry, budget);
  const raw = new Map(result.raw.map(row => [row.index, row.percent]));
  const groups = new Map(entry.definition.groups.map(g => [g.representative.trim(), g.members.map(id => id.trim())]));
  const description = (id: string) => Object.hasOwn(names, id) ? names[id] : 'Sin descripción';
  return createPortal(<dialog ref={ref} className="modal fp-print" aria-label={`Vista previa de ${kind}`} onCancel={close}>
    <header className="dialog-actions"><button onClick={close}>Cerrar</button>
      <button className="primary" onClick={() => window.print()}>Imprimir</button></header>
    <article>
      <h1>{title}</h1>
      <h2>{project?.name}</h2>
      <p>{[project?.client, project?.location].filter(Boolean).join(' · ')}</p>
      <p>Fecha de costo <b>{project?.settings?.cost_date || '—'}</b> · {budget.name} ({budget.currency})</p>
      <p>Fórmula <b>{entry.code} · {entry.definition.name}</b></p>
      <p>Subpresupuestos · {budget.sub_budgets.filter(s => ids.includes(s.id)).map(s => s.name).join(' / ')}</p>
      {kind === 'agrupamiento' ? <table aria-label={title}>
        <thead><tr><th>IU</th><th>Descripción</th><th>Acumulado</th><th>Porcentaje</th></tr></thead>
        <tbody>{result.grouped.flatMap(row => [row.index, ...(groups.get(row.index) ?? [])].map((id, i) =>
          <tr key={id}><td>{i ? '　└ ' : ''}{id}</td><td>{description(id)}</td>
            <td className="numeric">{!i && row.percent + '%'}</td><td className="numeric">{raw.get(id)}%</td></tr>))}</tbody>
      </table> : <>
        <table aria-label={title}>
          <thead><tr><th>Monomio</th><th>Factor</th><th>Porcentaje</th><th>IU</th><th>Descripción</th></tr></thead>
          <tbody>{result.monomials.flatMap(m => m.indices.map((id, i) =>
            <tr key={id}><td>{!i && m.symbol}</td><td className="numeric">{!i && m.coefficient}</td>
              <td className="numeric">{m.shares[i]}%</td><td>{id}</td><td>{description(id)}</td></tr>))}</tbody>
          <tfoot><tr><th>Total</th><th className="numeric">{result.total_coefficient}</th><td colSpan={3} /></tr></tfoot>
        </table>
        <p className="fp-expression">{result.expression}</p>
        {result.monomials.some(m => !m.symbol) && <p>Fórmula incompleta. K omite los monomios sin símbolo.</p>}
      </>}
    </article>
  </dialog>, document.body);
}
