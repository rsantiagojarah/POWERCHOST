import { useMemo, useState } from 'react';
import type { OpenDialog } from './dialog';
import { amount, newId, type Budget, type EditBudget } from './model';
import type { FooterLine, FooterScope } from './footer-model';
import { activeFooterLines, activeLines, amountInWords, applyScope, budgetForFooter, nextVariable, polynomialRole, resolvedFooter } from './footer-data';
import { FooterAssistant } from './footer-assistant';
import type { ApuResourceActionsContext } from './apu-resource-actions';
import type { TitleCatalogService } from './title-catalog';
import { FooterBreakdown } from './footer-breakdown';
import { FooterImport } from './footer-import';
import { useCalculation } from './workspace';

export function CostSummary({ budget, editBudget, open, resourceActions, titles, close }: {
  budget: Budget; editBudget: EditBudget; open: OpenDialog;
  resourceActions: ApuResourceActionsContext; titles: TitleCatalogService; close: () => void;
}) {
  const { projects, resources } = resourceActions.data;
  const footer = resolvedFooter(budget);
  const closed = budget.status === 'closed';
  const contract = !budget.direct_administration;
  const [selected, setSelected] = useState(footer.lines?.[0]?.id ?? '');
  const [subBudgetId, setSubBudgetId] = useState('');
  const lines = activeLines(footer, subBudgetId || undefined);
  const selectedLine = lines.find((line) => line.id === selected) ?? lines[0];
  const fixedRole = contract && ['CD', 'ST', 'IGV', 'PT'].includes(selectedLine?.variable.toUpperCase());
  const [detailOpen, setDetailOpen] = useState(true);
  const [importing, setImporting] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const gg = lines.find(line => line.variable.trim().toUpperCase() === 'GG');
  const detail = detailOpen && selectedLine?.kind === 'breakdown' ? selectedLine : undefined;
  const position = lines.indexOf(selectedLine);
  const locked = closed || (footer.scope === 'summary_only' && Boolean(subBudgetId));
  const previewBudget = useMemo(() => budgetForFooter(budget, subBudgetId), [budget, subBudgetId]);
  const preview = useCalculation(previewBudget, resources);
  const shown = preview.calculation?.preview?.totals;
  const pending = useMemo(() => new Set(preview.calculation?.preview?.issues
    .filter(issue => issue.kind !== 'quantity').map(issue => issue.analysis_id)), [preview.calculation]);
  const footerError = preview.calculation?.error ?? shown?.footer_error;
  const amounts = useMemo(() => new Map((shown?.footer_lines ?? []).map((line) => [line.id, line])), [shown]);

  function editLines(mutator: (lines: FooterLine[]) => void) {
    if (locked) return;
    editBudget((current) => {
      current.footer = resolvedFooter(current);
      mutator(activeFooterLines(current.footer, subBudgetId));
    });
  }

  function showOverhead() {
    if (!gg) return;
    const show = () => { setSelected(gg.id); setDetailOpen(true); };
    if (gg.kind === 'breakdown') return show();
    if (locked || gg.kind !== 'calculation') return;
    const scope = footer.scope === 'shared' || !footer.scope ? 'el diseño compartido' :
      budget.sub_budgets.find(sub => sub.id === subBudgetId)?.name ?? 'la hoja resumen';
    open({
      title: 'Desagregar gastos generales',
      description: `En ${scope} se reemplazará la fórmula GG = ${gg.formula || '0'}` +
        (gg.percent ? ` (${gg.percent} %)` : '') +
        ' por la suma del detalle. El importe será cero hasta que agregues insumos o análisis. Las demás filas se conservan.',
      action: 'Desagregar',
      apply: () => {
        editLines(items => {
          const target = items.find(item => item.id === gg.id);
          if (!target) return;
          target.kind = 'breakdown';
          target.formula = '';
          target.breakdown ??= { rows: [] };
        });
        show();
      },
    });
  }

  function insert(breakdown: boolean) {
    const line = newLine(lines);
    if (breakdown) {
      line.kind = 'breakdown';
      line.description = 'Desagregado';
      line.formula = '';
      line.breakdown = { rows: [] };
    }
    editLines(items => items.splice(position + 1, 0, line));
    setSelected(line.id);
    setDetailOpen(true);
  }

  return (
    <section className={'panel workspace-view footer-view' + (detail ? ' has-detail' : '')}>
      <header className="panel-title"><h2>Pie de presupuesto</h2><span>{budget.name}</span>
        <button disabled={gg?.kind !== 'breakdown' && (locked || gg?.kind !== 'calculation')}
          title={gg ? 'Abrir el desagregado de GG' : 'Este diseño no contiene la variable GG'}
          onClick={showOverhead}>Gastos generales</button>
      </header>
      <div className="footer-toolbar">
        <label>Subpresupuesto
          <select aria-label="Subpresupuesto del pie" value={subBudgetId} onChange={event => {
            setSubBudgetId(event.target.value); setSelected(''); setDetailOpen(false);
          }}>
            <option value="">Hoja resumen</option>
            {budget.sub_budgets.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
          </select>
        </label>
        <fieldset disabled={locked}>
          <legend className="sr-only">Alcance</legend>
          {([['summary_only', 'Pie solo en la hoja resumen'], ['shared', 'Mismo diseño en resumen y subpresupuestos'],
            ['per_sub_budget', 'Diseño distinto por subpresupuesto']] as [FooterScope, string][]).map(([scope, label]) => (
            <label key={scope}><input type="radio" name="footer-scope" checked={(footer.scope ?? 'shared') === scope}
              onChange={() => editBudget((current) => { current.footer = applyScope(resolvedFooter(current), scope,
                current.sub_budgets.map((sub) => sub.id)); })} />{label}</label>
          ))}
        </fieldset>
      </div>
      {footerError && <p role="alert">{footerError}</p>}
      <div className="footer-layout">
        {!detail && <aside className="insertion-bar" aria-label="Acciones del pie de presupuesto">
          <button disabled={locked} onClick={() => setAssistant(true)}>Asistente</button>
          <button disabled={locked} onClick={() => setImporting(true)}>Importar</button>
          <div className="tool-separator" />
          <button disabled={locked} onClick={() => insert(false)}>Insertar Fila</button>
          <button disabled={locked} onClick={() => insert(true)}>Ins. Desagregado</button>
          <button disabled={locked || !selectedLine} onClick={() => removeLine(selectedLine, lines, editLines, open)}>Eliminar</button>
          <div className="tool-separator" />
          <button disabled={!shown || shown.footer_lines?.some(l => l.pending)} onClick={() => shown && open({
            title: 'Total (En Letras)', description: amountInWords(shown.total, budget.currency), apply: () => undefined,
          })}>Total (En Letras)</button>
          <button disabled={locked || !selectedLine?.variable || (fixedRole && !selectedLine.ignore_in_polynomial)}
            aria-pressed={Boolean(selectedLine?.ignore_in_polynomial)}
            onClick={() => editLines(items => {
              const item = items.find(entry => entry.id === selectedLine?.id);
              if (item) item.ignore_in_polynomial = !item.ignore_in_polynomial;
            })}>Ignorar en Polinom.</button>
        </aside>}
        <div className="table-scroll footer-table">
          <table aria-label="Conceptos del pie de presupuesto" data-contract={contract}>
            <thead><tr><th>Descripción</th><th>Var</th><th className="numeric">%</th><th>Fórmula</th>
              {contract && <th title="Participación predeterminada en la fórmula polinómica">Polinómica</th>}
              <th className="numeric">Importe ({budget.currency})</th></tr></thead>
            <tbody>{lines.map((line) => {
              const calculated = amounts.get(line.id);
              return (
                <tr key={line.id} className={line.id === selectedLine?.id ? 'selected' : undefined}
                  onClick={() => { setSelected(line.id); setDetailOpen(true); }}
                  onFocus={() => setSelected(line.id)} data-total={line.variable === 'PT'}>
                  <td style={{ paddingLeft: 9 + (line.indent ?? 0) * 16, fontWeight: line.bold ? 700 : 400 }}>
                    {locked || line.kind === 'separator' || line.kind === 'thick_separator' ? line.description || (line.kind === 'thick_separator' ? '════' : '────')
                      : <input aria-label={`Descripción ${line.variable}`} value={line.description}
                        onChange={(event) => editLines((items) => { const item = items.find((entry) => entry.id === line.id); if (item) item.description = event.target.value; })} />}
                  </td>
                  <td>{locked || !line.variable ? line.variable
                    : <input aria-label={`Variable ${line.variable}`} value={line.variable}
                      onChange={(event) => editLines((items) => { const item = items.find((entry) => entry.id === line.id); if (item) item.variable = event.target.value.trim().toUpperCase(); })} />}</td>
                  <td className="numeric">{line.kind === 'breakdown' ? 'auto' : locked || line.kind !== 'calculation' ? (line.percent || '—')
                    : <input aria-label={`Porcentaje ${line.variable}`} value={line.percent}
                      onChange={(event) => editLines((items) => { const item = items.find((entry) => entry.id === line.id); if (item) item.percent = event.target.value; })} />}</td>
                  <td>{locked || line.kind !== 'calculation' ? (line.kind === 'breakdown' ? <button className="text-button footer-detail-link"
                      aria-expanded={detail?.id === line.id}>«Detalle»</button> : line.formula)
                    : <input aria-label={`Fórmula ${line.variable}`} value={line.formula}
                      onChange={(event) => editLines((items) => { const item = items.find((entry) => entry.id === line.id); if (item) item.formula = event.target.value; })} />}</td>
                  {contract && <td className="footer-role" title={polynomialRole(line) === 'GG + UT'
                    ? 'Importe conjunto según el IU seleccionado en cada fórmula' : undefined}>{polynomialRole(line)}</td>}
                  <td className="numeric">{line.ignore_in_polynomial && <span className="footer-ignored" title="Ignorado en polinómica">∅</span>}{calculated?.pending ? '???' : amount(calculated?.amount)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        {!detail && <aside className="row-tools" aria-label="Orden y formato del pie">
          <button disabled={locked || position <= 0} onClick={() => moveLine(selectedLine, -1, editLines)}>Subir</button>
          <button disabled={locked || position < 0 || position >= lines.length - 1} onClick={() => moveLine(selectedLine, 1, editLines)}>Bajar</button>
          <div className="tool-separator" />
          <button disabled={locked || !selectedLine} aria-pressed={Boolean(selectedLine?.bold)} onClick={() => editLines(items => {
            const item = items[position]; if (item) item.bold = !item.bold;
          })}>Negrita</button>
          <button disabled={locked || !selectedLine} onClick={() => editLines(items => {
            const item = items[position]; if (item) item.indent = ((item.indent ?? 0) + 1) % 3;
          })}>Sangría</button>
          <div className="tool-separator" />
          <button disabled={locked} title="Insertar línea gruesa" onClick={() => editLines(items => items.push(separator('thick_separator')))}>Ins. Línea Gr.</button>
          <button disabled={locked} title="Insertar línea simple" onClick={() => editLines(items => items.push(separator('separator')))}>Ins. Línea</button>
        </aside>}
      </div>
      {detail ? <FooterBreakdown key={subBudgetId + '/' + detail.id} budget={budget} line={detail} titles={titles} totals={shown}
        pending={pending} close={() => setDetailOpen(false)} subBudgetId={subBudgetId} resourceActions={resourceActions} closed={locked} editBudget={editBudget} open={open} />
        : <footer className="footer-close"><button onClick={close} title="Volver al presupuesto">Cerrar</button></footer>}
      {assistant && !locked && <FooterAssistant budget={previewBudget} resources={resources}
        defaultDirect={Boolean(budget.direct_administration && !budget.footer.lines?.length)}
        scope={budget.sub_budgets.find(sub => sub.id === subBudgetId)?.name ?? 'Hoja resumen'}
        cancel={() => setAssistant(false)} accept={source => {
          editLines(items => items.splice(0, items.length, ...source));
          setSelected(source[0].id);
          setDetailOpen(false);
          setAssistant(false);
        }} />}
      {importing && !locked && <FooterImport projects={projects} budget={budget} cancel={() => setImporting(false)}
        accept={source => {
          editLines(items => items.splice(0, items.length, ...source));
          setSelected(source[0].id);
          setDetailOpen(false);
          setImporting(false);
        }} />}
    </section>
  );
}

function newLine(lines: FooterLine[]): FooterLine {
  const variable = nextVariable(lines);
  return { id: newId(), kind: 'calculation', description: 'Nueva línea', variable, percent: '', formula: '0', bold: false, indent: 0 };
}

function separator(kind: FooterLine['kind']): FooterLine {
  return { id: newId(), kind, description: '', variable: '', percent: '', formula: '' };
}

function moveLine(selected: FooterLine | undefined, delta: number, editLines: (mutator: (lines: FooterLine[]) => void) => void) {
  if (!selected) return;
  editLines((items) => {
    const index = items.findIndex((item) => item.id === selected.id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
  });
}

function removeLine(selected: FooterLine | undefined, lines: FooterLine[], editLines: (mutator: (lines: FooterLine[]) => void) => void, open: OpenDialog) {
  if (!selected) return;
  const used = lines.some((line) => line.id !== selected.id &&
    line.formula.toUpperCase().match(/[A-Z][A-Z0-9]*/g)?.includes(selected.variable.toUpperCase()));
  if (used) { open({ title: 'No se puede eliminar', description: `Otra fórmula usa la variable ${selected.variable}.`, apply: () => undefined }); return; }
  editLines((items) => { const index = items.findIndex((item) => item.id === selected.id); if (index >= 0) items.splice(index, 1); });
}
