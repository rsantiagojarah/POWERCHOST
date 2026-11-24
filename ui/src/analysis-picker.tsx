import { useEffect, useId, useRef, useState } from 'react';
import { analysisCode, analysisGroup, catalogEntries, catalogKey, copyCatalogAnalysis, filterCatalog, localCatalogAnalysis,
  type AnalysisCatalog, type AnalysisData, type CatalogEntry } from './analysis-catalog';
import type { AnalysisFilter, AnalysisPickerFilters } from './analysis-picker-filters';
import { openAnalysisData, openNewAnalysis } from './analysis-picker-forms';
import { useAnalysisPreview } from './analysis-preview';
import { ApuComponentTable, ApuCostSummary } from './apu-component-table';
import { describeError } from './bridge';
import type { OpenDialog } from './dialog';
import { amount, type Analysis, type AnalysisTotals, type Budget, type BudgetIssue,
  type Id, type Resource } from './model';
import { analysisUnitKey } from './node-actions';
import './styles/apu.css';
import './styles/analysis-picker.css';

export type AnalysisSelection = { analysis: Analysis; isNew: boolean };
export type AnalysisInsertion = { keepOpen: boolean; before: boolean };

interface AnalysisPickerProps {
  budget: Budget;
  catalog: AnalysisCatalog;
  resources: Resource[];
  filters: AnalysisPickerFilters;
  totals?: AnalysisTotals[];
  issues?: BudgetIssue[];
  unit?: string;
  selectedId?: Id | null;
  mode: 'insert' | 'link';
  canInsertBefore?: boolean;
  open: OpenDialog;
  onAccept: (choice: AnalysisSelection | null, options?: AnalysisInsertion) => void;
  onEditData: (id: Id, data: AnalysisData) => void;
  onClose: () => void;
}

export function AnalysisPicker({ budget, catalog, resources, filters, totals, issues, unit, selectedId: initialSelection,
  mode, canInsertBefore, open, onAccept, onEditData, onClose }: AnalysisPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const registering = useRef(false);
  const retryCopies = useRef(new Map<string, Analysis>());
  const title = useId();
  const [keepOpen, setKeepOpen] = useState(false);
  const [preparedKey, setPreparedKey] = useState<string>();
  const [initialKey] = useState(() => initialSelection ? catalogKey(budget.id, initialSelection) : undefined);
  const [selectedKey, setSelectedKey] = useState(initialKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const { code, description, unit: unitFilter, productivity, group } = filters.values;
  const visible = filterCatalog(catalogEntries(catalog, budget, group !== undefined), filters.values, unit, initialKey, preparedKey);
  const selected = visible.find((entry) => entry.key === selectedKey) ?? visible[0];
  const form = { budget, project: catalog.project, open };
  const matchesUnit = (analysis: Analysis) => unit === undefined || analysisUnitKey(analysis.unit) === analysisUnitKey(unit);
  const canAccept = selected && matchesUnit(localCatalogAnalysis(budget, catalog.project, selected) ?? selected.analysis);
  const editable = budget.status === 'draft' && selected?.local ? selected.analysis : undefined;
  const previewBudget = selected?.budget ?? budget;
  const preview = useAnalysisPreview(previewBudget, resources, selected?.analysis.id,
    selected?.local ? totals : undefined, selected?.local ? issues : undefined);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function updateFilter(name: AnalysisFilter, value: string) {
    setPreparedKey(undefined);
    setError('');
    filters.update(name, value);
  }

  function selectPrepared(analysis: Analysis) {
    const key = catalogKey(budget.id, analysis.id);
    setPreparedKey(key);
    setSelectedKey(key);
  }

  function editDraft(source?: Analysis) {
    setError('');
    openNewAnalysis(form, unit, source, async (analysis) => {
      selectPrepared(await catalog.register(analysis));
    });
  }

  function editData(analysis: Analysis) {
    setError('');
    openAnalysisData(form, analysis, (data) => {
      onEditData(analysis.id, data);
      selectPrepared(analysis);
      filters.update('code', '');
    });
  }

  async function accept(entry: CatalogEntry, before = false) {
    if (registering.current) return;
    const options = mode === 'insert' ? { keepOpen, before } : undefined;
    const existing = localCatalogAnalysis(budget, catalog.project, entry);
    if (!matchesUnit(existing ?? entry.analysis)) return;
    if (existing) {
      onAccept({ analysis: existing, isNew: false }, options);
      return;
    }
    registering.current = true;
    setPending(true);
    setError('');
    try {
      const copy = retryCopies.current.get(entry.key) ?? copyCatalogAnalysis(entry);
      retryCopies.current.set(entry.key, copy);
      const analysis = await catalog.register(copy);
      retryCopies.current.delete(entry.key);
      if (!matchesUnit(analysis)) {
        setError(`La copia local usa la unidad ${analysis.unit}.`);
        return;
      }
      onAccept({ analysis, isNew: false }, options);
    } catch (problem) {
      setError(describeError(problem));
    } finally {
      registering.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className="modal apu-picker analysis-picker" aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!registering.current) onClose();
      }}
      onKeyDown={(event) => {
        const key = event.key.toLowerCase();
        if (!(event.ctrlKey || event.metaKey) || !['s', 'd', '4'].includes(key)) return;
        event.preventDefault();
        event.stopPropagation();
        if (registering.current) return;
        if (key === 'd' && selected && matchesUnit(selected.analysis)) editDraft(selected.analysis);
        if (key === '4') updateFilter('group', '');
      }}>
      <header className="panel-title">
        <h2 id={title}>Buscador de análisis de costos</h2>
        {unit && <span>Unidad de la partida · {unit}</span>}
      </header>
      <div className="view-tools apu-picker-filters">
        <label>Código <input type="search" autoFocus value={code} disabled={pending}
          onChange={(event) => updateFilter('code', event.target.value)} /></label>
        <label>Descripción <input type="search" value={description} disabled={pending}
          onChange={(event) => updateFilter('description', event.target.value)} /></label>
        {unit === undefined && <label>Unidad <input type="search" value={unitFilter} disabled={pending}
          onChange={(event) => updateFilter('unit', event.target.value)} /></label>}
        <label>Rendimiento <input type="search" inputMode="decimal" value={productivity} disabled={pending}
          onChange={(event) => updateFilter('productivity', event.target.value)} /></label>
        <label>Grupo <input type="search" list={`${title}-groups`} disabled={pending} value={group ?? analysisGroup(catalog.project)}
          onChange={(event) => updateFilter('group', event.target.value)} /></label>
        <datalist id={`${title}-groups`}>{catalog.projects.map((project) => (
          <option key={project.id} value={analysisGroup(project)} label={project.name} />
        ))}</datalist>
        <button type="button" disabled={pending} onClick={() => editDraft()}>Nuevo</button>
        <button type="button" disabled={!selected || !matchesUnit(selected.analysis) || pending}
          onClick={() => selected && editDraft(selected.analysis)}>Duplicar</button>
        <button type="button" disabled={!editable || pending} onClick={() => editable && editData(editable)}>Editar Datos</button>
      </div>
      <div className="table-scroll apu-picker-catalog">
        <table aria-label="Análisis disponibles">
          <thead><tr><th scope="col">Código</th><th scope="col">Descripción</th><th scope="col">Unidad</th>
            <th scope="col" className="numeric">Rendimiento</th><th scope="col">Grupo y revisión</th></tr></thead>
          <tbody>{visible.map((entry) => {
            const { analysis } = entry;
            const active = entry.key === selected?.key;
            return (
              <tr key={entry.key} className={active ? 'selected' : undefined} data-current-revision={entry.local}
                onClick={() => { if (!registering.current) setSelectedKey(entry.key); }} onDoubleClick={() => void accept(entry)}>
                <td className="code">{analysisCode(analysis)}</td>
                <td>{analysis.own_code && <span className="code analysis-own-code">{analysis.own_code}</span>}
                  <button type="button" className="text-button" aria-pressed={active} disabled={pending}
                    onClick={() => setSelectedKey(entry.key)}>{analysis.name}</button></td>
                <td>{analysis.unit}</td>
                <td className="numeric">{amount(analysis.productivity, 4)}</td>
                <td className="analysis-picker-group">{analysisGroup(entry.project)}
                  <small title={entry.project.name}>{entry.budget.name}</small></td>
              </tr>
            );
          })}</tbody>
        </table>
        {!visible.length && <p className="empty compact">No hay análisis para estos filtros.</p>}
      </div>
      <section className="apu-picker-preview" aria-label="Vista previa del análisis de costos">
        <header className="panel-title">
          <h2>Vista previa del análisis de costos</h2>
          {selected && <span>{selected.analysis.name} · {selected.analysis.unit}</span>}
        </header>
        {preview.error && <p className="empty compact" role="status" title={preview.error}>No se pudo calcular la vista previa.</p>}
        {selected ? (
          <div className="apu-work-area">
            <ApuComponentTable analysis={selected.analysis} budget={previewBudget} resources={resources}
              totals={preview.totals} issues={preview.issues} />
            <ApuCostSummary analysis={selected.analysis} currency={previewBudget.currency} resources={resources}
              totals={preview.totals} issues={preview.issues} />
          </div>
        ) : <p className="empty compact">Selecciona un análisis para consultar sus aportes.</p>}
      </section>
      <footer className="dialog-actions">
        {error && <p className="error-text analysis-picker-error" role="alert">{error}</p>}
        {mode === 'insert' && <>
          <label className="analysis-picker-repeat"><input type="checkbox" checked={keepOpen} disabled={pending}
            onChange={(event) => setKeepOpen(event.target.checked)} /> Insertar varias partidas sin cerrar esta ventana</label>
          <button type="button" disabled={!canAccept || !canInsertBefore || pending}
            onClick={() => selected && void accept(selected, true)}>Insertar Antes De…</button>
        </>}
        {mode === 'link' && initialSelection && <button type="button" disabled={pending} onClick={() => onAccept(null)}>Quitar vínculo</button>}
        <button type="button" className="primary" disabled={!canAccept || pending} onClick={() => selected && void accept(selected)}>
          {pending ? 'Incorporando…' : 'Aceptar'}
        </button>
        <button type="button" disabled={pending} onClick={onClose}>Cancelar</button>
      </footer>
    </dialog>
  );
}
