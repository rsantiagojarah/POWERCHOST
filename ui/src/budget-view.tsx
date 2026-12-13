import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { AnalysisCatalog, AnalysisData } from './analysis-catalog';
import { AnalysisEditor } from './analysis-editor';
import { AnalysisPicker } from './analysis-picker';
import type { AnalysisPickerFilters } from './analysis-picker-filters';
import { BudgetGrid } from './budget-grid';
import { BudgetToolbar, SubBudgetNavigation } from './budget-navigation';
import type { OpenDialog } from './dialog';
import { MeasurementEditor } from './measurement-editor';
import { amount, type Budget, type BudgetIssue, type BudgetNode, type BudgetPreview, type BudgetTotals, type EditBudget,
  type Id, type Resource, type SubBudget } from './model';
import { insertAnalysisItem, nodeEditor, pasteNodes, removeNode, type EditSubBudget } from './node-actions';
import { moveNode, subtree } from './structure';
import type { RecalculationSnapshot } from './workspace';

interface BudgetViewProps {
  budget: Budget;
  resources: Resource[];
  sub: SubBudget;
  selected?: BudgetNode;
  totals?: BudgetTotals;
  issues?: BudgetIssue[];
  published?: BudgetPreview;
  recalculation?: RecalculationSnapshot;
  analysisFilters: AnalysisPickerFilters;
  analysisCatalog: AnalysisCatalog;
  recalculate: () => void;
  select: (id: Id) => void;
  editBudget: EditBudget;
  editSub: EditSubBudget;
  open: OpenDialog;
  subBudgets?: SubBudget[];
  selectSub?: (id: Id) => void;
  showResources?: () => void;
  showSummary?: () => void;
}

interface CopiedNodes { budget: Id; root: Id; nodes: BudgetNode[] }
interface Insertion { subId: Id; anchorId?: Id; cursorId?: Id }

const MIN_SPLIT = 30;
const MAX_SPLIT = 72;
const boundedSplit = (value: number) => Math.max(MIN_SPLIT, Math.min(MAX_SPLIT, Math.round(value)));

function AnalysisInspection({ item, close, children }: { item: BudgetNode; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  return (
    <dialog ref={dialog} className="modal analysis-inspection" aria-labelledby={title}
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="analysis-inspection-body">
        <header className="panel-title"><h2 id={title}>Análisis de costos</h2><span>{item.code} · {item.name}</span>
          <button type="button" className="close-inspection" onClick={close}>Cerrar análisis</button></header>
        {children}
      </div>
    </dialog>
  );
}

export function BudgetView({
  budget, resources, sub, selected, totals, issues, published, recalculation, analysisFilters,
  analysisCatalog, recalculate, select, editBudget, editSub, open, subBudgets, selectSub, showResources, showSummary,
}: BudgetViewProps) {
  const [details, setDetails] = useState<'apu' | 'measure'>('apu');
  const [clipboard, setClipboard] = useState<CopiedNodes>();
  const [inspected, setInspected] = useState<Id>();
  const [insertion, setInsertion] = useState<Insertion>();
  const [insertedId, setInsertedId] = useState<Id>();
  const [split, setSplit] = useState(55);
  const top = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLElement>(null);
  const topId = useId();
  const editable = budget.status === 'draft';
  const subtitleParent = selected?.kind === 'title' ? selected : sub.nodes.find((node) => node.kind === 'title' && node.id === selected?.parent_id);
  const actions = { budget, sub, open, edit: editSub, editBudget, select };

  function addTitle(subtitle = false) {
    if (!editable || (subtitle && !subtitleParent)) return;
    nodeEditor({ ...actions, select: (id) => { select(id); setInsertedId(id); } },
      budget.analyses, selected, undefined, { subtitle });
  }

  function changeSub(id: Id) {
    if (id === sub.id || !selectSub) return;
    setInsertion(undefined);
    setInspected(undefined);
    setInsertedId(undefined);
    selectSub(id);
  }

  function edit(node: BudgetNode) {
    if (editable) nodeEditor(actions, budget.analyses, selected, node);
  }

  function order(direction: number) {
    if (selected && editable) editSub((current) => moveNode(current.nodes, selected.id, direction));
  }

  function copy() {
    if (!selected) return;
    setClipboard({ budget: budget.id, root: selected.id, nodes: subtree(sub.nodes, selected.id) });
  }

  const canPaste = editable && clipboard?.budget === budget.id;
  function paste() {
    if (!clipboard || !canPaste) return;
    const parent = selected?.kind === 'title' ? selected.id : selected?.parent_id;
    pasteNodes(actions, clipboard.nodes, clipboard.root, parent);
  }

  function applyQuantity(id: Id, value: string) {
    editSub((current) => {
      const target = current.nodes.find((node) => node.id === id);
      if (target?.kind === 'item' && !target.measurements.length) target.quantity = value;
    });
  }

  function editAnalysisData(id: Id, data: AnalysisData) {
    editBudget((current) => {
      const analysis = current.analyses.find((item) => item.id === id);
      if (analysis) Object.assign(analysis, data);
    });
  }

  function renderAnalysis(item: BudgetNode) {
    return <AnalysisEditor key={item.id} budget={budget} subId={sub.id} node={item} resources={resources}
      open={open} edit={editBudget} filters={analysisFilters} catalog={analysisCatalog} issues={issues} analysisTotals={totals?.analyses}
      onEditData={editAnalysisData} usageSnapshot={recalculation}
      totals={totals?.analyses.find((analysis) => analysis.id === item.analysis_id)} />;
  }

  const item = selected?.kind === 'item' ? selected : undefined;
  const insertionAnchor = insertion?.anchorId ? sub.nodes.find((node) => node.id === insertion.anchorId) : undefined;
  const inspection = inspected ? sub.nodes.find((node) => node.id === inspected && node.kind === 'item') : undefined;
  const splitStyle = { '--budget-top': `${split}fr`, '--budget-bottom': `${100 - split}fr` } as CSSProperties;
  const provisional = Boolean(published?.issues.length);
  return (
    <div className="budget-layout" style={splitStyle}>
      <section id={topId} ref={top} className="panel budget-panel">
        <header className="panel-title"><h2>Presupuesto</h2><span title={sub.name}>{sub.name}</span>
          {recalculation && <span>Recálculo pendiente</span>}
          <strong className={`heading-total${provisional ? ' provisional-amount' : ''}`}>
            {provisional ? 'Costo directo provisional' : 'Costo directo'} · {budget.currency} {amount(published?.totals.direct_cost)}
          </strong>
        </header>
        <BudgetToolbar recalculate={recalculate} showResources={showResources} showSummary={showSummary} />
        <div className="budget-workspace">
          <aside className="insertion-bar" aria-label="Inserción de filas">
            <button disabled={!editable} onClick={() => addTitle()}>＋ Título</button>
            <button disabled={!editable || !subtitleParent} title={subtitleParent ? `Insertar dentro de ${subtitleParent.name}` : 'Selecciona un título o una partida dentro de un título.'}
              onClick={() => addTitle(true)}>＋ Subtítulo</button>
            <button disabled={!editable} onClick={() => setInsertion({ subId: sub.id, anchorId: selected?.id })}>＋ Partida</button>
            <div className="tool-separator" />
            <button disabled={!editable || !selected} onClick={() => selected && edit(selected)}>Editar</button>
            <button disabled={!editable || !selected} onClick={() => selected && removeNode(actions, selected)}>Quitar</button>
          </aside>
          <BudgetGrid key={sub.id} nodes={sub.nodes} totals={published?.totals.nodes} issues={published?.issues} selected={selected?.id} reveal={insertedId}
            currency={budget.currency} select={select} edit={edit} editQuantity={editable ? applyQuantity : undefined}
            inspectMeasures={(node) => { select(node.id); setDetails('measure'); }}
            inspectAnalysis={(node) => { select(node.id); setDetails('apu'); setInspected(node.id); }} copy={copy} paste={paste} />
          <aside className="row-tools" aria-label="Acciones con filas">
            <button disabled={!editable || !selected} onClick={() => order(-1)}>↑ Subir</button>
            <button disabled={!editable || !selected} onClick={() => order(1)}>↓ Bajar</button>
            <div className="tool-separator" />
            <button disabled={!selected} onClick={copy}>Copiar</button>
            <button disabled={!canPaste} onClick={paste}>Pegar</button>
          </aside>
        </div>
      </section>
      <div className="budget-divider" role="separator" tabIndex={0} aria-orientation="horizontal"
        aria-label="Ajustar altura del presupuesto y el detalle" aria-controls={topId}
        aria-valuemin={MIN_SPLIT} aria-valuemax={MAX_SPLIT} aria-valuenow={split} aria-valuetext={`${split} % para el presupuesto`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId) || !top.current || !bottom.current) return;
          const upper = top.current.getBoundingClientRect();
          const height = upper.height + bottom.current.getBoundingClientRect().height;
          if (height > 0) setSplit(boundedSplit(100 * (event.clientY - upper.top) / height));
        }}
        onKeyDown={(event) => {
          if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          if (event.key === 'Home') setSplit(MIN_SPLIT);
          else if (event.key === 'End') setSplit(MAX_SPLIT);
          else setSplit((value) => boundedSplit(value + (event.key === 'ArrowDown' ? 5 : -5)));
        }}
      />
      <section ref={bottom} className="panel budget-detail" aria-label="Detalle de partida">
        <header className="panel-title detail-heading">
          <div className="detail-tabs" aria-label="Tipo de detalle">
            <button className={details === 'apu' ? 'active' : ''} aria-pressed={details === 'apu'} onClick={() => setDetails('apu')}>Análisis de costos</button>
            <button className={details === 'measure' ? 'active' : ''} aria-pressed={details === 'measure'} onClick={() => setDetails('measure')}>Planilla de metrados</button>
          </div>
          {item && <span title={item.name}>{item.code} · {item.name}</span>}
        </header>
        {!item ? <p className="empty compact">Selecciona una partida para consultar su detalle.</p> : details === 'apu' ? renderAnalysis(item) : (
          <MeasurementEditor node={item} total={totals?.nodes.find((node) => node.id === item.id)} editable={editable} open={open}
            change={(change) => editSub((current) => {
              const target = current.nodes.find((node) => node.id === item.id);
              if (target) change(target);
            })} />
        )}
      </section>
      <footer className="budget-footer">
        {selectSub && subBudgets && subBudgets.length > 0 && (
          <SubBudgetNavigation subBudgets={subBudgets} active={sub.id} select={changeSub} />
        )}
        <span className="sub-budget-status">{sub.nodes.length} filas</span>
      </footer>
      {editable && insertion?.subId === sub.id && (
        <AnalysisPicker budget={budget} catalog={analysisCatalog} resources={resources} totals={totals?.analyses} issues={issues}
          mode="insert" filters={analysisFilters}
          selectedId={insertionAnchor?.analysis_id} canInsertBefore={Boolean(insertionAnchor)} open={open}
          onEditData={editAnalysisData}
          onClose={() => setInsertion(undefined)} onAccept={(choice, options) => {
            if (choice) {
              const target = options?.before ? insertion.anchorId : insertion.cursorId ?? insertion.anchorId;
              const id = insertAnalysisItem(actions, choice.analysis, choice.isNew, target, options?.before);
              setInsertedId(id);
              setDetails('apu');
              if (options?.keepOpen) {
                if (!options.before) setInsertion({ ...insertion, cursorId: id });
                return;
              }
            }
            setInsertion(undefined);
          }} />
      )}
      {inspection && <AnalysisInspection key={inspection.id} item={inspection} close={() => setInspected(undefined)}>
        {renderAnalysis(inspection)}
      </AnalysisInspection>}
    </div>
  );
}
