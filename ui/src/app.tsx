import { useEffect, useMemo, useRef, useState } from 'react';
import { useAnalysisPickerFilters } from './analysis-picker-filters';
import { pendingAnalysisUnits } from './analysis-units';
import { BudgetView } from './budget-view';
import { CostSummary, ResourceCatalog } from './cost-views';
import { FormDialog, type DialogRequest } from './dialog';
import { FormulaView } from './formula-view';
import { amount, type EditBudget, type Project, type Workspace } from './model';
import type { EditSubBudget } from './node-actions';
import { applyProjectForm, projectEditor, type ProjectActions, type Selection } from './project-actions';
import { ProjectForm } from './project-form';
import { prepareProjectCatalogs, protectedProjectReferences } from './project-catalog-data';
import { ProjectNavigation, WorkBrowser } from './project-view';
import { ScheduleView } from './schedule-view';
import { useCalculation, useWorkspace } from './workspace';

const tabs = [
  { id: 'works', label: 'Obras' },
  { id: 'budget', label: 'Presupuesto' },
  { id: 'resources', label: 'Insumos' },
  { id: 'summary', label: 'Pie de presupuesto' },
  { id: 'schedule', label: 'Programación' },
  { id: 'formula', label: 'Fórmula polinómica' },
] as const;
type Page = typeof tabs[number]['id'];

function selectedContext(data?: Workspace, selection: Selection = {}) {
  const project = data?.projects.find((entry) => entry.id === selection.project) ?? data?.projects[0];
  const budget = project?.budgets.find((entry) => entry.id === selection.budget) ?? project?.budgets[0];
  const sub = budget?.sub_budgets.find((entry) => entry.id === selection.sub) ?? budget?.sub_budgets[0];
  const node = sub?.nodes.find((entry) => entry.id === selection.node) ?? sub?.nodes.find((entry) => entry.kind === 'item');
  return { project, budget, sub, node };
}

export function App() {
  const workspace = useWorkspace();
  const [page, setPage] = useState<Page>('works');
  const [selection, setSelection] = useState<Selection>({});
  const [contextOpen, setContextOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogRequest>();
  const [projectForm, setProjectForm] = useState<Project | null>();
  const [formulaPending, setFormulaPending] = useState(false);
  const [formulaGeneration, setFormulaGeneration] = useState(0);
  const [closeConfirmation, setCloseConfirmation] = useState(false);
  const closeState = useRef({ pending: false, busy: false });
  closeState.current = { pending: workspace.dirty || formulaPending || projectForm !== undefined || Boolean(dialog),
    busy: Boolean(workspace.busy) };

  useEffect(() => {
    const currentWindow = window.__TAURI__?.window?.getCurrentWindow();
    if (!currentWindow) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void currentWindow.onCloseRequested((event) => {
      if (closeState.current.busy || closeState.current.pending) {
        event.preventDefault();
        if (!closeState.current.busy) setCloseConfirmation(true);
      }
    }).then((stop) => { if (disposed) stop(); else unlisten = stop; }).catch(console.error);
    return () => { disposed = true; unlisten?.(); };
  }, []);
  const data = workspace.stored?.data;
  const projectCatalogs = useMemo(() => projectForm === undefined ? undefined : prepareProjectCatalogs(data?.catalogs),
    [projectForm, data?.catalogs]);
  const protectedReferences = useMemo(() => protectedProjectReferences(data?.projects ?? []), [data?.projects]);
  const { project, budget, sub, node } = selectedContext(data, selection);
  const analysisFilters = useAnalysisPickerFilters(budget?.id);
  const { calculation, recalculate } = useCalculation(budget, data?.resources);
  const recalculation = budget && workspace.recalculations.get(budget.id);
  const { calculation: previousCalculation } = useCalculation(
    recalculation?.preview ? undefined : recalculation?.budget, recalculation?.resources,
  );
  const published = recalculation ? recalculation.preview ?? previousCalculation?.preview : calculation?.preview;
  const hasPendingUnits = useMemo(() => budget ? pendingAnalysisUnits(budget).length > 0 : false, [budget]);
  const totals = calculation?.preview?.totals;
  const issues = calculation?.preview?.issues;
  const provisional = Boolean(issues?.length);
  const pendingData = issues?.some(({ kind }) => kind === 'quantity')
    ? 'Completa los metrados pendientes de las partidas.' : 'Completa los datos pendientes del APU.';
  const revision = workspace.stored?.revision ?? 0;
  const recalculateMessage = 'Recálculo pendiente. Usa Recalcular todo o F5.';

  function discardFormula(proceed: () => void) {
    if (!formulaPending) { proceed(); return; }
    setDialog({
      title: 'Cambios de fórmula sin guardar', action: 'Descartar cambios', danger: true,
      description: 'Guarda las fórmulas antes de salir si deseas conservar los cambios.',
      apply: () => {
        setFormulaPending(false);
        setFormulaGeneration((generation) => generation + 1);
        proceed();
      },
    });
  }

  const actions: ProjectActions | undefined = data ? {
    select: (value) => discardFormula(() => setSelection(value)), mutate: workspace.mutate, open: setDialog, data,
    openProject: (value) => setProjectForm(value ?? null),
    isRecalculationPending: (id) => workspace.recalculations.has(id),
  } : undefined;

  const editBudget: EditBudget = (edit, newResource) => workspace.mutate((current) => {
    const target = current.projects.find((entry) => entry.id === project?.id)?.budgets.find((entry) => entry.id === budget?.id);
    if (target?.status === 'draft') {
      if (newResource) current.resources.push(newResource);
      edit(target);
    }
  });

  function recalculateBudget() {
    if (hasPendingUnits && budget?.status === 'draft') {
      editBudget((current) => {
        for (const { node, unit } of pendingAnalysisUnits(current)) node.unit = unit;
      });
    }
    if (budget) workspace.clearRecalculation(budget.id);
    recalculate();
  }

  useEffect(() => {
    function handleSave(event: KeyboardEvent) {
      if (event.key === 'F5') {
        event.preventDefault();
        if (!dialog && projectForm === undefined && !workspace.busy) recalculateBudget();
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      if (!dialog && projectForm === undefined) workspace.save();
    }
    window.addEventListener('keydown', handleSave);
    return () => window.removeEventListener('keydown', handleSave);
  }, [workspace.save, workspace.busy, dialog, projectForm, recalculateBudget]);

  const editSub: EditSubBudget = (edit) => editBudget((current) => {
    const target = current.sub_budgets.find((entry) => entry.id === sub?.id);
    if (target) edit(target);
  });

  function reload() {
    if (formulaPending) {
      discardFormula(() => { setPage('works'); workspace.reload(); });
      return;
    }
    if (!workspace.dirty) workspace.reload();
    else setDialog({
      title: 'Volver a abrir', action: 'Descartar cambios', danger: true,
      description: 'Se abrirá la versión guardada y se descartarán los cambios pendientes.',
      apply: workspace.reload,
    });
  }

  return (
    <div className="app-shell">
      <header className="titlebar">
        <h1>PowerChost</h1><span className="title-divider" />
        <span className="work-title" title={project?.name}>{project?.name ?? 'Presupuestos de obra'}</span>
        <div className="title-actions">
          <button disabled={!actions || Boolean(workspace.busy) || formulaPending} onClick={() => actions && projectEditor(actions)}>Nueva obra</button>
          <button disabled={Boolean(workspace.busy)} onClick={reload}>Volver a abrir</button>
          <button title="Ctrl+S" disabled={!workspace.dirty || Boolean(workspace.busy)} className="primary" onClick={workspace.save}>Guardar</button>
          <button disabled={!budget || !totals || provisional || hasPendingUnits || Boolean(recalculation) || Boolean(workspace.busy)}
            title={recalculation ? recalculateMessage : hasPendingUnits ? 'Usa Recalcular todo para actualizar las unidades antes de exportar.' :
              provisional ? pendingData : undefined}
            onClick={() => budget && workspace.exportExcel(budget, project?.settings ? {
              letterhead_left: project.settings.letterhead_left, letterhead_right: project.settings.letterhead_right,
            } : undefined)}>Exportar Excel</button>
        </div>
      </header>
      {actions && <fieldset className="work-area" disabled={Boolean(workspace.busy)} inert={Boolean(workspace.busy)}>
        <nav className="main-tabs" aria-label="Vistas de trabajo">
          {tabs.map((tab) => <button key={tab.id} type="button" className={tab.id === page ? 'active' : ''}
            aria-current={tab.id === page ? 'page' : undefined}
            onClick={() => { if (tab.id !== page) discardFormula(() => setPage(tab.id)); }}>{tab.label}</button>)}
          <button type="button" aria-expanded={contextOpen} aria-controls="project-context"
            onClick={() => setContextOpen((value) => !value)}>Obra y revisión</button>
        </nav>
        {contextOpen && <div id="project-context"><ProjectNavigation actions={actions} project={project} budget={budget} sub={sub}
          editsLocked={formulaPending} /></div>}
        <main className="main-content">
          {page === 'works' && <WorkBrowser actions={actions} active={project} budget={budget} sub={sub} showBudget={() => setPage('budget')} />}
          {page === 'budget' && (project && budget && sub ? <BudgetView budget={budget} sub={sub} selected={node}
            resources={actions.data.resources} totals={totals} issues={issues} recalculate={recalculateBudget}
            published={published} recalculation={recalculation}
            analysisCatalog={{ project, projects: workspace.savedProjects,
              register: (analysis) => workspace.registerAnalysis(project, budget, analysis) }}
            editBudget={editBudget} editSub={editSub} open={setDialog} analysisFilters={analysisFilters}
            select={(id) => setSelection({ project: project?.id, budget: budget.id, sub: sub.id, node: id })} /> : (
            <section className="panel empty">Abre una obra con un subpresupuesto para ver sus partidas.</section>
          ))}
          {page === 'resources' && <ResourceCatalog key={budget?.id} data={actions.data} budget={budget} project={project}
            subBudgetId={sub?.id} usageBudget={recalculation?.budget} usageResources={recalculation?.resources}
            recalculationPending={Boolean(recalculation)} recalculate={recalculateBudget}
            onImportResources={(rows) => {
              if (!project || !budget) throw new Error('Selecciona una revisión en borrador.');
              workspace.importBudgetResources(project.id, budget.id, rows);
            }}
            onReplaceResource={async (source, destination, factor) => {
              if (!project || !budget) throw new Error('Selecciona una revisión en borrador.');
              await workspace.replaceBudgetResource(project.id, budget.id, source, destination, factor, calculation?.preview);
            }} editBudget={editBudget} mutate={workspace.mutate} open={setDialog} />}
          {page === 'summary' && (budget ? <CostSummary budget={budget} editBudget={editBudget} open={setDialog}
            totals={published?.totals} /> : <section className="panel empty">Abre un presupuesto para consultar sus costos.</section>)}
          {page === 'schedule' && (budget ? <ScheduleView key={budget.id} budget={budget} revision={revision}
            dirty={workspace.dirty} recalculationPending={Boolean(recalculation)} /> :
            <section className="panel empty">Abre un presupuesto para programar sus partidas.</section>)}
          {page === 'formula' && (budget ? <FormulaView key={`${budget.id}-${formulaGeneration}`} budget={budget} resources={actions.data.resources}
            revision={revision} dirty={workspace.dirty} recalculationPending={Boolean(recalculation)} onDirty={setFormulaPending} open={setDialog} /> :
            <section className="panel empty">Abre un presupuesto para definir sus fórmulas.</section>)}
        </main>
      </fieldset>}
      {!actions && <main className="panel startup"><h2>{workspace.busy || 'Datos de PowerChost'}</h2>
        {workspace.notice && <p role="alert" className="error-text">{workspace.notice.text}</p>}</main>}
      <footer className="status-bar" aria-live="polite">
        <span className={workspace.notice?.kind === 'error' || calculation?.error ? 'error-text' : undefined}>
          {workspace.busy || workspace.notice?.text || calculation?.error ||
            (recalculation ? recalculateMessage : hasPendingUnits ? 'Usa Recalcular todo para actualizar las unidades de las partidas.' :
              provisional ? `Cálculo provisional. ${pendingData}` :
              workspace.dirty ? 'Cambios sin guardar' : workspace.stored ? 'Base local · SQLite' : 'Conectando con la base local…')}
        </span>
        {budget && <span className="status-cost">{recalculation ? 'Total anterior' : provisional ? 'Total provisional' : 'Total'}
          {' · '}{budget.currency} {amount(published?.totals.total)}</span>}
      </footer>
      {dialog && <FormDialog request={dialog} close={() => setDialog(undefined)} />}
      {actions && projectCatalogs && projectForm !== undefined && <ProjectForm project={projectForm ?? undefined}
        folders={actions.data.folders} catalogs={projectCatalogs}
        protectedClientIds={protectedReferences.clients} protectedLocationIds={protectedReferences.locations}
        protectedCurrencyCodes={protectedReferences.currencies}
        apply={(values, catalogs) => applyProjectForm(actions, projectForm ?? undefined, values, catalogs)}
        close={() => setProjectForm(undefined)} />}
      {closeConfirmation && <FormDialog request={{
        title: 'Cambios sin guardar', action: 'Cerrar sin guardar', danger: true,
        description: 'Si cierras ahora, perderás los cambios pendientes.',
        apply: async () => { await window.__TAURI__?.window?.getCurrentWindow().destroy(); },
      }} close={() => setCloseConfirmation(false)} />}
    </div>
  );
}
