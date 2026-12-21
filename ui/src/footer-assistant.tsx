import { useEffect, useMemo, useRef, useState } from 'react';
import { amount, type Budget, type FooterLine, type Resource } from './model';
import { classicFooterLines, cloneFooterLines, directAdministrationLines, resolvedFooter } from './footer-data';
import { useCalculation } from './workspace';
import './styles/footer-assistant.css';

type Style = 'contract' | 'direct';
type Switches = { GG: boolean; EX: boolean };
const styles = { contract: 'Contratación', direct: 'Administración directa' };
const labels = { GG: 'Gastos generales', EX: 'Línea adicional' };
const find = (lines: FooterLine[], variable: string) => lines.find(line => line.variable.toUpperCase() === variable);

function template(budget: Budget, style: Style, checks: Switches) {
  const footer = resolvedFooter(budget);
  const old = footer.lines ?? [];
  const rate = (key: string, fallback: string) => find(old, key)?.percent ?? fallback;
  const rates = { ...footer, overhead_percent: rate('GG', footer.overhead_percent),
    profit_percent: rate('UT', footer.profit_percent), tax_percent: rate('IGV', footer.tax_percent) };
  const direct = directAdministrationLines(rates);
  const lines = style === 'direct' ? direct : classicFooterLines(rates, Boolean(budget.direct_administration));
  if (style === 'contract') {
    // La segunda casilla pertenece a la fila siguiente a utilidad.
    if (checks.EX) {
      lines.splice(3, 0, direct[2]);
      find(lines, 'ST')!.formula = 'CD+GG+UT+EX';
    }
    find(lines, 'IGV')!.description = 'IGV';
  }
  for (const key of ['GG', 'EX'] as const) {
    if (!checks[key]) continue;
    const target = find(lines, key)!;
    const oldLine = find(old, key);
    if (oldLine?.kind === 'breakdown') {
      Object.assign(target, cloneFooterLines([oldLine])[0], { variable: key });
    } else {
      target.kind = 'breakdown';
      target.formula = '';
      target.breakdown = { rows: [] };
    }
  }
  return { ...budget, footer: { ...footer, lines } };
}

type Preview = ReturnType<typeof template>;

function StylePanel({ style, sample, resources, checked, choose, toggle }: {
  style: Style; sample: Preview; resources: Resource[]; checked: boolean;
  choose: () => void; toggle: (key: keyof Switches) => void;
}) {
  const { calculation } = useCalculation(sample, resources);
  const totals = calculation?.preview?.totals;
  const rows = [...sample.footer.lines];
  if (style === 'contract' && !find(rows, 'EX')) rows.splice(3, 0, directAdministrationLines(sample.footer)[2]);
  return <section className="assistant-style" data-selected={checked}>
    <label className="assistant-choice">
      <input type="radio" name="footer-style" checked={checked} onChange={choose} />
      {styles[style]}
    </label>
    <table aria-label={styles[style]}>
      <colgroup><col className="assistant-check" /><col /><col className="assistant-rate" /><col className="assistant-value" /></colgroup>
      <tbody>{rows.map(row => {
        const key = row.variable;
        const result = totals?.footer_lines?.find(item => item.id === row.id);
        const detail = row.kind === 'breakdown';
        const blank = key === 'EX' && !detail;
        const rate = row.formula.includes('%') && row.percent ? row.percent + ' %' : '';
        const value = result?.pending ? '???' : amount(result?.amount);
        return <tr key={key} data-variable={key}>
          <td>{(key === 'GG' || key === 'EX') && <label>
            Desagregado
            <input type="checkbox" checked={detail} disabled={!checked}
              aria-label={'Desagregado · ' + labels[key] + ' · ' + styles[style]} onChange={() => toggle(key)} />
          </label>}</td>
          <th scope="row" aria-label={key === 'EX' ? 'Línea adicional' : undefined}>
            {key === 'EX' && !row.description ? <span className="assistant-placeholder">Línea adicional</span> : row.description}
          </th>
          <td className="numeric">{detail ? '«Auto»' : rate}</td>
          <td className="numeric" title={detail && row.breakdown?.rows.length ? value : undefined}>
            {detail ? '«Detalle»' : blank ? '—' : value}
          </td>
        </tr>;
      })}</tbody>
    </table>
    {calculation?.error && <p role="alert" className="error-text">{calculation.error}</p>}
  </section>;
}

export function FooterAssistant({ budget, scope, defaultDirect, resources, accept, cancel }: {
  budget: Budget; scope: string; defaultDirect: boolean; resources: Resource[];
  accept: (lines: FooterLine[]) => void; cancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = resolvedFooter(budget).lines ?? [];
  const previous: Style = defaultDirect || (find(current, 'EX') && !find(current, 'UT')) ? 'direct' : 'contract';
  const [style, setStyle] = useState<Style>(previous);
  const [confirm, setConfirm] = useState(false);
  const [options, setOptions] = useState(() => {
    const flags = { GG: find(current, 'GG')?.kind === 'breakdown', EX: find(current, 'EX')?.kind === 'breakdown' };
    const empty = { GG: false, EX: false };
    return { contract: previous === 'contract' ? flags : empty, direct: previous === 'direct' ? flags : empty };
  });
  const contract = useMemo(() => template(budget, 'contract', options.contract), [budget, options.contract]);
  const direct = useMemo(() => template(budget, 'direct', options.direct), [budget, options.direct]);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function apply() {
    const next = (style === 'contract' ? contract : direct).footer.lines;
    const shared = next.filter(row => find(current, row.variable));
    const custom = current.some((line, index) => {
      const target = shared[index];
      const changedFormula = target && line.formula !== target.formula &&
        !(line.variable === 'GG' && line.formula === 'CD*%/100' && target.kind === 'breakdown') &&
        !(line.variable === 'ST' && line.formula === 'CD+GG+UT' && target.formula === 'CD+GG+UT+EX');
      return !target || line.variable !== target.variable || changedFormula ||
        (line.description !== target.description && !(line.variable === 'IGV' && line.description === 'Impuesto')) ||
        line.kind === 'breakdown' && target.kind !== 'breakdown' || line.ignore_in_polynomial && !target.ignore_in_polynomial ||
        line.indent || Boolean(line.bold) !== Boolean(target.bold);
    });
    if (custom && !confirm) { setConfirm(true); return; }
    accept(cloneFooterLines(next));
  }

  return <dialog className="modal footer-assistant" ref={dialog} aria-label="Asistente para pie de presupuesto"
    onCancel={e => { e.preventDefault(); cancel(); }}>
    <header className="panel-title"><h2>Asistente para pie de presupuesto</h2><span>{scope} · {budget.currency}</span></header>
    <div className="assistant-body">
      <p>Seleccione el tipo de pie de presupuesto a utilizar</p>
      {(['contract', 'direct'] as const).map(key => <StylePanel key={key} style={key} resources={resources}
        sample={key === 'contract' ? contract : direct} checked={style === key}
        choose={() => { setConfirm(false); setStyle(key); }}
        toggle={variable => {
          setConfirm(false);
          setOptions(prev => ({ ...prev, [key]: { ...prev[key], [variable]: !prev[key][variable] } }));
        }} />)}
    </div>
    {confirm && <p className="assistant-confirm" role="alert">
      Se reemplazará el diseño actual. Los conceptos y detalles que no figuren en la selección se perderán.
    </p>}
    <footer className="dialog-actions">
      <button className="primary" onClick={apply}>{confirm ? 'Reemplazar pie' : 'Aceptar'}</button>
      <button onClick={cancel}>Cancelar</button>
    </footer>
  </dialog>;
}
