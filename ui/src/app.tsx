import { useEffect, useMemo, useState } from 'react';
import { useAnalysisPickerFilters } from './analysis-picker-filters';
import { pendingAnalysisUnits } from './analysis-units';
import { BudgetView } from './budget-view';
import type { ApuResourceActionsContext } from './apu-resource-actions';
import { BudgetExportActions } from './budget-export-actions';
import { BudgetToolbar } from './budget-navigation';
import { CostSummary, ResourceCatalog } from './cost-views';
import { FormDialog, type DialogRequest } from './dialog';
import { FormulaView } from './formula-view';
import { HistoryControls } from './history-controls';
import { amount, type EditBudget, type Id, type Project } from './model';
import type { EditSubBudget } from './node-actions';
import { applyProjectForm, projectEditor, selectedContext, type ProjectActions, type Selection } from './project-actions';
import { ProjectForm } from './project-form';
import { ProjectExchangeTools } from './project-exchange';
import { prepareProjectCatalogs, protectedProjectReferences } from './project-catalog-data';
import { ProjectNavigation, WorkBrowser } from './project-view';
import { useBrowserClipboard } from './project-transfer-tools';
import { ScheduleView } from './schedule-view';
import { useWorkCloseConfirmation } from './work-close-confirmation';
import { WorkHeader, WorkStatus, WorkTabs, type WorkPage } from './work-navigation';
import { useCalculation, useWorkspace } from './workspace';
export function App() {
  const clipboard = useBrowserClipboard();
  const [page, setPage] = useState<WorkPage>('works');
  const [selection, setSelection] = useState<Selection>({});
  const [folder, setFolder] = useState<Id>('');
  const workspace = useWorkspace({ page, selection, folder }, target => {
    setPage(target.page === 'formula' || target.page === 'schedule' ? 'budget' : target.page);
    setSelection(target.selection);
    setFolder(target.folder);
    clipboard.notify('');
  });
  const [contextOpen, setContextOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogRequest>();
  const [projectForm, setProjectForm] = useState<Project | null>();
  const [formulaPending, setFormulaPending] = useState(false);
  const [formulaGeneration, setFormulaGeneration] = useState(0);
  const [printPending, setPrintPending] = useState(false);
  const { closeConfirmation, dismissCloseConfirmation } = useWorkCloseConfirmation(
    workspace.dirty || formulaPending || projectForm !== undefined || Boolean(dialog), printPending || Boolean(workspace.busy));
  const data = workspace.stored?.data;
  const projectCatalogs = useMemo(() => projectForm === undefined ? undefined : prepareProjectCatalogs(data?.catalogs),
    [projectForm, data?.catalogs]);
  const protectedReferences = useMemo(() => protectedProjectReferences(data?.projects ?? []), [data?.projects]);
  const activeFolder = data?.folders.some(({ id }) => id === folder) ? folder : '';
  const visibleProjects = data?.projects.filter(({ folder_id }) => !activeFolder || folder_id === activeFolder) ?? [];
  const { project, budget, sub, node } = selectedContext(visibleProjects, selection);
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
  const footerPending = totals?.footer_lines?.some(line => line.pending), provisional = Boolean(issues?.length || footerPending);
  const pendingData = footerPending ? 'Revisa los datos pendientes del pie.' : issues?.some(({ kind }) => kind === 'quantity')
    ? 'Completa los metrados pendientes de las partidas.' : 'Completa los datos pendientes del APU.';
  const revision = workspace.stored?.revision ?? 0;
  const recalculateMessage = 'Recálculo pendiente. Usa Recalcular todo o F5.';
  const status = workspace.busy || workspace.notice?.text || calculation?.error ||
    (recalculation ? recalculateMessage : hasPendingUnits ? 'Usa Recalcular todo para actualizar las unidades de las partidas.' :
      provisional ? `Cálculo provisional. ${pendingData}` :
      workspace.dirty ? 'Cambios sin guardar' : workspace.stored ? 'Base local · SQLite' : 'Conectando con la base local…');
  const totalLabel = recalculation ? 'Total anterior' : provisional ? 'Total provisional' : 'Total';
  function discardFormula(proceed: () => void, description = 'Guarda las fórmulas antes de salir si deseas conservar los cambios.') {
    if (!formulaPending) { proceed(); return; }
    setDialog({
      title: 'Cambios de fórmula sin guardar', action: 'Descartar cambios', danger: true,
      description,
      apply: () => {
        setFormulaPending(false);
        setFormulaGeneration((generation) => generation + 1);
        proceed();
      },
    });
  }
  function show(next: WorkPage) {
    if (page !== next) discardFormula(() => setPage(next));
  }
  function filterFolder(id: Id) {
    if (id === activeFolder) return;
    discardFormula(() => {
      setFolder(id);
      if (!id) setSelection({ project: project?.id, budget: budget?.id, sub: sub?.id, node: node?.id });
      else if (project?.folder_id !== id) setSelection({ project: data?.projects.find(({ folder_id }) => folder_id === id)?.id });
    });
  }
  function revealFolder(id: Id) {
    if (activeFolder) discardFormula(() => setFolder(id));
  }
  function select(value: Selection) {
    discardFormula(() => {
      if (activeFolder && value.project !== project?.id) {
        const target = data?.projects.find(({ id }) => id === value.project);
        if (target && target.folder_id !== activeFolder) setFolder(target.folder_id ?? '');
      }
      setSelection(value);
    });
  }

  const actions: ProjectActions | undefined = data ? {
    select, mutate: workspace.mutate, open: setDialog, data,
    openProject: (value) => setProjectForm(value ?? null),
    isRecalculationPending: (id) => workspace.recalculations.has(id),
  } : undefined;
  const resourceActions: ApuResourceActionsContext | undefined = actions && project && budget ? {
    data: actions.data, project, mutate: workspace.mutate, onImportResources: rows => workspace.importBudgetResources(project.id, budget.id, rows),
    onReplaceResource: (source, destination, factor) => workspace.replaceBudgetResource(project.id, budget.id, source, destination, factor),
  } : undefined;
  const editBudget: EditBudget = (edit, newResource, catalogs) => workspace.mutate((current) => {
    const target = current.projects.find((entry) => entry.id === project?.id)?.budgets.find((entry) => entry.id === budget?.id);
    if (target?.status === 'draft') {
      if (newResource) current.resources.push(newResource);
      if (catalogs) current.catalogs = catalogs;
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
      discardFormula(() => { setPage('works'); workspace.reload(); }, workspace.dirty
        ? 'Se abrirá la versión guardada y se descartarán las fórmulas y los demás cambios pendientes.' : undefined);
      return;
    }
    if (!workspace.dirty) discardFormula(workspace.reload);
    else setDialog({
      title: 'Volver a abrir', action: 'Descartar cambios', danger: true,
      description: 'Se abrirá la versión guardada y se descartarán los cambios pendientes.',
      apply: () => discardFormula(workspace.reload),
    });
  }
  return (
    <div className={`app-shell${page === 'works' ? ' principal-screen' : ''}`}>
      <WorkHeader project={project} budget={budget} sub={sub} directCost={budget && {
        label: recalculation ? 'Costo directo anterior' : provisional ? 'Costo directo provisional' : 'Costo directo',
        value: `${budget.currency} ${amount(published?.totals.direct_cost)}`,
      }} actions={<>
          {page !== 'works' && project && <button type="button" aria-expanded={contextOpen} aria-controls={contextOpen ? 'project-context' : undefined}
            disabled={Boolean(workspace.busy)} onClick={() => setContextOpen((value) => !value)}>Obra y revisión</button>}
          <button disabled={!actions || Boolean(workspace.busy) || formulaPending} onClick={() => actions && projectEditor(actions)}>Nueva obra</button>
          <button disabled={Boolean(workspace.busy)} onClick={reload}>Volver a abrir</button>
          <HistoryControls workspace={workspace} disabled={formulaPending || page === 'formula' || page === 'schedule'} />
          <button title="Ctrl+S" disabled={!workspace.dirty || Boolean(workspace.busy)} className="primary" onClick={workspace.save}>Guardar</button>
          {page === 'works' && <ProjectExchangeTools project={project} dirty={workspace.dirty || formulaPending} disabled={!actions || Boolean(workspace.busy)}
            importFile={() => workspace.importFile(activeFolder, (id) => select({ project: id }))} exportFile={() => project && workspace.exportFile(project)} />}
          {page !== 'works' && <BudgetExportActions footerError={totals?.footer_error} disabled={!budget || !totals || provisional ||
            hasPendingUnits || Boolean(recalculation) || Boolean(workspace.busy)}
            reason={recalculation ? recalculateMessage : hasPendingUnits ? 'Usa Recalcular todo para actualizar las unidades antes de exportar.' :
              provisional ? pendingData : undefined}
            context={project && budget && data ? { project, budget, data, revision, formulaPending,
              saved: workspace.savedProjects.some(p => p.budgets.some(b => b.id === budget.id)) } : undefined}
            exportExcel={() => budget && workspace.exportExcel(budget, project?.settings ?? undefined)} printPending={setPrintPending} />}
      </>} />
      <div className="work-area">
        <WorkTabs page={page} disabled={!actions || Boolean(workspace.busy)} show={show} />
        {actions ? <fieldset className="work-pane" disabled={Boolean(workspace.busy)} inert={Boolean(workspace.busy)}>
          {contextOpen && page !== 'works' && project && <ProjectNavigation actions={actions} project={project} budget={budget} sub={sub}
            editsLocked={formulaPending} />}
            {page === 'resources' && <div className="secondary-tools">
            <button onClick={() => show('budget')}>Volver al presupuesto</button>
          </div>}
          <main className="main-content">
            {page === 'works' && <WorkBrowser actions={actions} active={project} budget={budget} sub={sub} showBudget={() => show('budget')}
              visibleProjects={visibleProjects} folder={activeFolder} filter={filterFolder} revealFolder={revealFolder} recalculations={workspace.recalculations}
              totals={published?.totals} totalsLabel={recalculation ? 'Importes anteriores' : provisional ? 'Importes provisionales' : undefined} clipboard={clipboard} />}
            {page === 'budget' && (project && budget && sub && resourceActions ? <BudgetView budget={budget} sub={sub} selected={node}
              resourceActions={resourceActions}
              resources={actions.data.resources} totals={totals} issues={issues} recalculate={recalculateBudget}
              published={published} recalculation={recalculation} titleCatalog={workspace.titleCatalog}
              analysisCatalog={{ project, projects: workspace.savedProjects,
                register: (analysis, descendants) => workspace.registerAnalysis(project, budget, analysis, descendants) }}
              editBudget={editBudget} editSub={editSub} open={setDialog} analysisFilters={analysisFilters}
              select={(id) => select({ project: project.id, budget: budget.id, sub: sub.id, node: id })}
              subBudgets={budget.sub_budgets} selectSub={(id: Id) => select({ project: project.id, budget: budget.id, sub: id })}
              showResources={() => show('resources')} showSummary={() => show('summary')} /> : (
              <div className="workspace-view"><BudgetToolbar recalculate={budget ? recalculateBudget : undefined}
                showResources={() => show('resources')} showSummary={budget ? () => show('summary') : undefined} />
                <section className="panel empty">Abre una obra con un subpresupuesto para ver sus partidas.</section></div>
            ))}
            {page === 'resources' && <ResourceCatalog key={budget?.id} data={actions.data} budget={budget} project={project}
              subBudgetId={sub?.id} usageBudget={recalculation?.budget} usageResources={recalculation?.resources}
              recalculationPending={Boolean(recalculation)} recalculate={recalculateBudget}
              onImportResources={resourceActions?.onImportResources ?? missingBudget}
              onReplaceResource={resourceActions?.onReplaceResource ?? missingBudget} editBudget={editBudget} mutate={workspace.mutate} open={setDialog} />}
            {page === 'summary' && (budget && resourceActions ? <CostSummary key={budget.id} budget={budget} editBudget={editBudget} open={setDialog}
              titles={workspace.titleCatalog} close={() => show('budget')} resourceActions={resourceActions} /> : <section className="panel empty">Abre un presupuesto para consultar sus costos.</section>)}
            {page === 'schedule' && (budget && project ? <ScheduleView key={budget.id} project={project} budget={budget} revision={revision}
              dirty={workspace.dirty} recalculationPending={Boolean(recalculation)} /> :
              <section className="panel empty">Abre un presupuesto para programar sus partidas.</section>)}
            {page === 'formula' && (budget ? <FormulaView key={`${budget.id}-${formulaGeneration}`} budget={budget} project={project} data={actions.data}
              revision={revision} dirty={workspace.dirty} recalculationPending={Boolean(recalculation)} onDirty={setFormulaPending} open={setDialog} /> :
              <section className="panel empty">Abre un presupuesto para definir sus fórmulas.</section>)}
          </main>
        </fieldset> : <main className="panel startup"><h2>{workspace.busy || 'Datos de PowerChost'}</h2>
          {workspace.notice && <p role="alert" className="error-text">{workspace.notice.text}</p>}</main>}
      </div>
      <WorkStatus message={status} error={Boolean(workspace.notice?.kind === 'error' || calculation?.error)}
        cost={budget && `${totalLabel} · ${budget.currency} ${amount(published?.totals.total)}`} />
      {dialog && <FormDialog request={dialog} close={() => setDialog(undefined)} />}
      {actions && projectCatalogs && projectForm !== undefined && <ProjectForm project={projectForm ?? undefined}
        folders={actions.data.folders} catalogs={projectCatalogs}
        protectedClientIds={protectedReferences.clients} protectedLocationIds={protectedReferences.locations}
        protectedCurrencyCodes={protectedReferences.currencies}
        apply={(values, catalogs) => {
          applyProjectForm(actions, projectForm ?? undefined, values, catalogs);
          revealFolder(values.folder_id);
        }}
        close={() => setProjectForm(undefined)} />}
      {closeConfirmation && <FormDialog request={{
        title: 'Cambios sin guardar', action: 'Cerrar sin guardar', danger: true,
        description: 'Si cierras ahora, perderás los cambios pendientes.',
        apply: async () => { await window.__TAURI__?.window?.getCurrentWindow().destroy(); },
      }} close={dismissCloseConfirmation} />}
    </div>
  );
}
function missingBudget(): never { throw new Error('Selecciona una revisión en borrador.'); }
