import { useEffect, useId, useRef, useState } from 'react';
import { analysisGroup, catalogEntries, catalogKey, copyCatalogGraph, filterCatalog, localCatalogAnalysis,
  type AnalysisCatalog, type AnalysisData, type CatalogEntry } from './analysis-catalog';
import type { AnalysisFilter, AnalysisPickerFilters } from './analysis-picker-filters';
import { openAnalysisData, openNewAnalysis } from './analysis-picker-forms';
import { AnalysisPickerCatalog } from './analysis-picker-catalog';
import { useAnalysisPreview } from './analysis-preview';
import { ApuComponentTable, ApuCostSummary } from './apu-component-table';
import { describeError } from './bridge';
import type { OpenDialog } from './dialog';
import { type Analysis, type AnalysisTotals, type Budget, type BudgetIssue,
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
  mode: 'insert' | 'link' | 'subanalysis';
  canInsertBefore?: boolean;
  acceptError?: (analysis: Analysis) => string | undefined;
  open: OpenDialog;
  onAccept: (choice: AnalysisSelection | null, options?: AnalysisInsertion) => void;
  onEditData: (id: Id, data: AnalysisData) => void;
  onAddDraft: (analysis: Analysis) => void;
  onClose: () => void;
}

export function AnalysisPicker({ budget, catalog, resources, filters, totals, issues, unit, selectedId: initialSelection,
  mode, canInsertBefore, acceptError, open, onAccept, onEditData, onAddDraft, onClose }: AnalysisPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const registering = useRef(false);
  const retryCopies = useRef(new Map<string, { root: Analysis; descendants: Analysis[] }>());
  const title = useId();
  const [keepOpen, setKeepOpen] = useState(false);
  const [preparedKey, setPreparedKey] = useState<string>();
  const [initialKey] = useState(() => initialSelection ? catalogKey(budget.id, initialSelection) : undefined);
  const [selectedKey, setSelectedKey] = useState(initialKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const { group } = filters.values;
  const visible = filterCatalog(catalogEntries(catalog, budget, group !== undefined), filters.values, unit, initialKey, preparedKey);
  const selected = visible.find((entry) => entry.key === selectedKey) ?? visible[0];
  const form = { budget, project: catalog.project, open };
  const matchesUnit = (analysis: Analysis) => unit === undefined || analysisUnitKey(analysis.unit) === analysisUnitKey(unit);
  const chosen = selected ? localCatalogAnalysis(budget, catalog.project, selected) ?? selected.analysis : undefined;
  const rejection = chosen ? acceptError?.(chosen) : undefined;
  const canAccept = Boolean(chosen && matchesUnit(chosen) && !rejection);
  const inserting = mode !== 'link';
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
    if (source && selected && !selected.local && source.components.some(c => c.sub_analysis_id)) {
      setError('Para duplicar este análisis, primero incorpóralo con sus subpartidas.');
      return;
    }
    openNewAnalysis(form, unit, source, async (analysis) => {
      // A local subpartida may still be unsaved. Keep the duplicate in the
      // same draft and retain its shared child links until the user saves.
      if (source && selected?.local && source.components.some(c => c.sub_analysis_id)) {
        onAddDraft(analysis);
        selectPrepared(analysis);
        return;
      }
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
    const options = inserting ? { keepOpen, before } : undefined;
    const existing = localCatalogAnalysis(budget, catalog.project, entry);
    const candidate = existing ?? entry.analysis;
    if (!matchesUnit(candidate) || acceptError?.(candidate)) return;
    if (existing) {
      onAccept({ analysis: existing, isNew: false }, options);
      return;
    }
    registering.current = true;
    setPending(true);
    setError('');
    try {
      const copy = retryCopies.current.get(entry.key) ?? copyCatalogGraph(entry);
      retryCopies.current.set(entry.key, copy);
      const analysis = await catalog.register(copy.root, copy.descendants);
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
      <div className="analysis-picker-layout">
      <aside className="analysis-picker-sidebar" aria-label="Herramientas del buscador de análisis">
        <button type="button" disabled={!selected || !matchesUnit(selected.analysis) || pending}
          onClick={() => selected && editDraft(selected.analysis)}>Duplicar</button>
        <button type="button" disabled={pending} onClick={() => editDraft()}>Nuevo</button>
        <button type="button" disabled={!editable || pending} onClick={() => editable && editData(editable)}>Editar Datos</button>
        <section className="analysis-picker-groups" aria-label="Grupos de análisis">
          <h3>Grupos</h3>
          {catalog.projects.map((project) => <button key={project.id} type="button" title={project.name} disabled={pending}
            aria-pressed={(group ?? analysisGroup(catalog.project)) === analysisGroup(project)}
            onClick={() => updateFilter('group', analysisGroup(project))}>{analysisGroup(project)}</button>)}
          <small>Ctrl+4 para limpiar el filtro de grupo</small>
        </section>
      </aside>
      <AnalysisPickerCatalog entries={visible} selectedKey={selected?.key} filters={filters} group={group ?? analysisGroup(catalog.project)}
        projects={catalog.projects} lockedUnit={unit} pending={pending} onFilter={updateFilter}
        onSelect={(key) => { if (!registering.current) setSelectedKey(key); }} onAccept={(entry) => void accept(entry)} />
      <div className="dialog-actions analysis-picker-insertion" role="group" aria-label="Inserción y selección del análisis">
        {(rejection || error) && <p className="error-text analysis-picker-error" role="alert">{rejection || error}</p>}
        {inserting && <label className="analysis-picker-repeat"><input type="checkbox" checked={keepOpen} disabled={pending}
          onChange={(event) => setKeepOpen(event.target.checked)} /> {mode === 'subanalysis'
            ? 'Insertar varias subpartidas sin cerrar esta ventana' : 'Insertar varias partidas sin cerrar esta ventana'}</label>}
        {mode === 'link' && initialSelection && <button type="button" disabled={pending} onClick={() => onAccept(null)}>Quitar vínculo</button>}
        <button type="button" className="primary" disabled={!canAccept || pending} onClick={() => selected && void accept(selected)}>
          {pending ? 'Incorporando…' : 'Aceptar'}
        </button>
        {inserting && <button type="button" disabled={!canAccept || !canInsertBefore || pending}
          onClick={() => selected && void accept(selected, true)}>Insertar Antes De…</button>}
        <button type="button" disabled={pending} onClick={onClose}>Cancelar</button>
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
      </div>
    </dialog>
  );
}
