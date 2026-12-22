import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { describeError } from './bridge';
import type { Id } from './model';
import { loadFormulaDefinitions, type FormulaDefinitions } from './planning-api';
import { exportPrintReports, selectPrintDirectory, type PrintContext, type PrintSelection } from './print-assistant-api';
import './styles/print-assistant.css';

const globalReports = {
  summary: 'Imprimir hoja resumen',
  total_supplies: 'Imprimir listado total de insumos',
  expenses: 'Imprimir desagregado de gastos generales',
} as const;
const subReports = { budgets: 'Presupuesto', analyses: 'Análisis', supplies: 'Insumos' } as const;
const formulaReports = { formulas: 'Fórmula', groupings: 'Agrupamiento' } as const;
type GlobalReport = keyof typeof globalReports;
type RowReport = keyof typeof subReports | keyof typeof formulaReports;
type ReportRow = { id: Id; name: string };

function allReports(subs: ReportRow[], formulas: ReportRow[], enabled: boolean): PrintSelection {
  const subIds = enabled ? subs.map(({ id }) => id) : [];
  const formulaIds = enabled ? formulas.map(({ id }) => id) : [];
  return {
    summary: enabled, total_supplies: enabled, expenses: enabled,
    budgets: subIds, analyses: subIds, supplies: subIds, formulas: formulaIds, groupings: formulaIds,
  };
}

function ReportTable({ rows, columns, selection, title, meters, change }: {
  rows: ReportRow[];
  columns: Partial<Record<RowReport, string>>;
  selection: PrintSelection;
  title: string;
  meters?: boolean;
  change: (key: RowReport, id: Id, value: boolean) => void;
}) {
  const entries = Object.entries(columns) as [RowReport, string][];
  return <div className="print-table-scroll">
    <table aria-label={title}>
      <thead><tr>
        <th scope="col" className="print-item">Ítem</th>
        <th scope="col">{title}</th>
        {meters && <th scope="col" className="print-choice">Metrados</th>}
        {entries.map(([key, label]) => <th key={key} scope="col" className="print-choice">{label}</th>)}
      </tr></thead>
      <tbody>{rows.map((row, index) => <tr key={row.id}>
        <td className="print-item code">{String(index + 1).padStart(2, '0')}</td>
        <th scope="row" className="print-row-name" title={row.name}>{row.name}</th>
        {meters && <td className="print-choice" title="La planilla de metrados estará disponible en otra entrega.">
          <input type="checkbox" disabled aria-label={`Metrados de ${row.name}`} />
        </td>}
        {entries.map(([key, label]) => <td key={key} className="print-choice">
          <input type="checkbox" aria-label={`${label} de ${row.name}`} checked={selection[key].includes(row.id)}
            onChange={event => change(key, row.id, event.currentTarget.checked)} />
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export function PrintAssistant({ context, close, onPending }: {
  context: PrintContext;
  close: () => void;
  onPending: (pending: boolean) => void;
}) {
  const titleId = useId(), pathId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [definitions, setDefinitions] = useState<FormulaDefinitions>();
  const [selection, setSelection] = useState(() => allReports(context.budget.sub_budgets, [], true));
  const subs = context.budget.sub_budgets;
  const formulas = definitions?.entries.map(({ id, definition }) => ({ id, name: definition.name })) ?? [];
  const selected = Object.values(selection).some(value => Array.isArray(value) ? value.length > 0 : value);
  const pendingFormulas = context.formulaPending && !!(selection.formulas.length || selection.groupings.length);
  const { revision, saved, budget: { id } } = context;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  useEffect(() => {
    let active = true;
    const loaded = saved ? loadFormulaDefinitions({ budget_id: id, expected_revision: revision })
      : Promise.resolve<FormulaDefinitions>({ version: 0, entries: [] });
    void loaded.then(value => {
      if (!active) return;
      setDefinitions(value);
      const ids = value.entries.map(({ id }) => id);
      setSelection(current => ({ ...current, formulas: ids, groupings: ids }));
    }, reason => { if (active) setLoadError(describeError(reason)); });
    return () => { active = false; };
  }, [id, revision, saved]);

  function clearMessage() {
    setNotice('');
    setError('');
  }

  function chooseAll(enabled: boolean) {
    clearMessage();
    setSelection(allReports(subs, formulas, enabled));
  }

  function changeRow(key: RowReport, row: Id, value: boolean) {
    clearMessage();
    setSelection(current => ({ ...current, [key]: value ? [...current[key], row] : current[key].filter(id => id !== row) }));
  }

  function globalCheck(key: GlobalReport) {
    return <label className="print-global">
      <input type="checkbox" checked={selection[key]} onChange={event => {
        clearMessage();
        const checked = event.currentTarget.checked;
        setSelection(current => ({ ...current, [key]: checked }));
      }} />{globalReports[key]}
    </label>;
  }

  async function perform(operation: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    onPending(true);
    clearMessage();
    try {
      await operation();
    } catch (error) {
      setError(describeError(error));
    } finally {
      working.current = false;
      setBusy(false);
      onPending(false);
    }
  }

  function browse() {
    void perform(async () => {
      const result = await selectPrintDirectory(path.trim());
      if (result !== null) setPath(result);
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dest = path.trim();
    if (!definitions || !selected || pendingFormulas || !dest) return;
    void perform(async () => {
      const count = await exportPrintReports(context, { budget_id: id, expected_revision: revision },
        definitions.version, selection, dest);
      setNotice(count === 1 ? `Se guardó 1 archivo Excel en ${dest}.` : `Se guardaron ${count} archivos Excel en ${dest}.`);
    });
  }

  function cancel() { if (!working.current) close(); }

  return <dialog ref={dialog} className="modal print-assistant" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); cancel(); }}
    onKeyDown={event => {
      if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}>
    <header className="panel-title"><h2 id={titleId}>Asistente para imprimir</h2>
      <button type="button" className="print-close" aria-label="Cerrar" disabled={busy} onClick={cancel}>×</button>
    </header>
    <form onSubmit={submit}>
      <fieldset className="print-body" disabled={busy} aria-busy={busy || (!definitions && !loadError)}>
        <div className="print-destination">
          <label htmlFor={pathId}>Carpeta destino</label>
          <input id={pathId} value={path} onChange={event => { clearMessage(); setPath(event.currentTarget.value); }} autoFocus />
          <button type="button" onClick={browse}>Seleccionar</button>
        </div>
        <div className="print-options">
          <div className="print-actions">
            <button type="button" disabled={!definitions} onClick={() => chooseAll(true)}>Seleccionar todo</button>
            <button type="button" disabled={!definitions} onClick={() => chooseAll(false)}>Quitar selección a todo</button>
          </div>
          {globalCheck('summary')}
          <ReportTable title="Subpresupuesto" meters rows={subs} columns={subReports} selection={selection} change={changeRow} />
          {globalCheck('total_supplies')}
          {globalCheck('expenses')}
          <ReportTable title="Fórmulas polinómicas" rows={formulas} columns={formulaReports} selection={selection} change={changeRow} />
        </div>
      </fieldset>
      {(error || loadError) && <p className="print-message error-text" role="alert">{error || loadError}</p>}
      {!definitions && !loadError && <p className="print-message" role="status">Cargando fórmulas de la revisión…</p>}
      {pendingFormulas && <p className="print-message" role="status">Guarda los cambios de las fórmulas o desmarca sus informes.</p>}
      {notice && <p className="print-message" role="status">{notice}</p>}
      <footer className="dialog-actions">
        <button type="submit" className="primary" disabled={busy || !definitions || !selected || pendingFormulas || !path.trim()}>Aceptar</button>
        <button type="button" disabled={busy} onClick={cancel}>Cancelar</button>
      </footer>
    </form>
  </dialog>;
}
