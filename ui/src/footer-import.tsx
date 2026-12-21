import { useEffect, useRef, useState } from 'react';
import type { Budget, FooterLine, Project } from './model';
import { activeLines, cloneFooterLines, resolvedFooter } from './footer-data';

interface Props {
  projects: Project[];
  budget: Budget;
  cancel: () => void;
  accept: (lines: FooterLine[]) => void;
}

export function FooterImport({ projects, budget, cancel, accept }: Props) {
  const sources = projects.flatMap(project => project.budgets.filter(other => other.id !== budget.id)
    .map(other => ({ other, label: project.name + ' · ' + other.name })));
  const [source, setSource] = useState(sources[0]?.other.id);
  const [sub, setSub] = useState('');
  const origin = sources.find(item => item.other.id === source)?.other;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const lines = origin ? activeLines(resolvedFooter(origin), sub) : [];
  const prices = new Set(budget.prices.filter(p => p.amount).map(p => p.resource_id));
  const analyses = new Set(budget.analyses.map(a => a.id));
  const absent = lines.flatMap(line => line.breakdown?.rows ?? [])
    .filter(row => (row.resource_id && !prices.has(row.resource_id)) || (row.analysis_id && !analyses.has(row.analysis_id)));
  return <dialog ref={dialog} className="modal footer-lookup" aria-label="Importar pie de presupuesto" onCancel={cancel}>
    <header className="panel-title"><h2>Importar pie de presupuesto</h2></header>
    {origin ? <>
      <div className="dialog-body">
        <label className="form-control">Origen
          <select value={source} onChange={e => { setSource(e.target.value); setSub(''); }}>
            {sources.map(s => <option key={s.other.id} value={s.other.id}>{s.label}</option>)}
          </select>
        </label>
        {origin.footer.scope === 'per_sub_budget' && <label className="form-control">Diseño
          <select value={sub} onChange={e => setSub(e.target.value)}>
            <option value="">Hoja resumen</option>
            {origin.sub_budgets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>}
      </div>
      <div className="table-scroll"><table aria-label="Vista previa del pie">
        <thead><tr><th>Descripción</th><th>Variable</th><th>%</th><th>Fórmula</th></tr></thead>
        <tbody>{lines.map(line => <tr key={line.id}>
          <td>{line.description || '—'}</td><td>{line.variable}</td><td>{line.percent}</td>
          <td>{line.breakdown ? <details><summary>Detalle ({line.breakdown.rows.length})</summary>
            {line.breakdown.rows.map(row => <div key={row.id}>{row.code} · {row.description}</div>)}</details> : line.formula}</td>
        </tr>)}</tbody>
      </table></div>
      <p>Se reemplazará el pie seleccionado. Los vínculos se calcularán con los precios de la revisión actual.</p>
      {absent.length > 0 && <p className="error-text" role="alert">Sin precio o análisis en el destino · {absent.map(r => r.description).join(', ')}</p>}
    </> : <p>No hay otra revisión de PowerChost para importar.</p>}
    <footer className="dialog-actions">
      <button disabled={!lines.length} className="primary" onClick={() => accept(cloneFooterLines(lines))}>Reemplazar pie</button>
      <button onClick={cancel}>Cancelar</button>
    </footer>
  </dialog>;
}
