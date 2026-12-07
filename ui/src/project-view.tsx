import type { Budget, Id, Project, SubBudget } from './model';
import { budgetEditor, closeBudget, copyProject, projectEditor, subBudgetEditor, type ProjectActions } from './project-actions';
import { ProjectFolders } from './project-folders';
import './styles/project-browser.css';

function RevisionSelect({ actions, project, budget }: { actions: ProjectActions; project?: Project; budget?: Budget }) {
  return (
    <label>Revisión
      <select value={budget?.id ?? ''} disabled={!project?.budgets.length}
        onChange={(event) => actions.select({ project: project?.id, budget: event.target.value })}>
        {!project?.budgets.length && <option value="">Sin revisiones</option>}
        {project?.budgets.map((item) => <option key={item.id} value={item.id}>
          {item.name}{item.status === 'closed' ? ' · Cerrada' : ''}
        </option>)}
      </select>
    </label>
  );
}

export function ProjectNavigation({ actions, project, budget, sub, editsLocked }: {
  actions: ProjectActions;
  project: Project;
  budget?: Budget;
  sub?: SubBudget;
  editsLocked: boolean;
}) {
  return (
    <section className="context-bar" aria-label="Obra y presupuesto activos" id="project-context">
      <label>Obra
        <select value={project.id} onChange={(event) => actions.select({ project: event.target.value })}>
          {actions.data.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <RevisionSelect actions={actions} project={project} budget={budget} />
      <label>Subpresupuesto
        <select disabled={!budget?.sub_budgets.length} value={sub?.id ?? ''}
          onChange={(event) => actions.select({ project: project.id, budget: budget?.id, sub: event.target.value })}>
          {!budget?.sub_budgets.length && <option value="">Sin subpresupuestos</option>}
          {budget?.sub_budgets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="context-actions">
        <button disabled={editsLocked} onClick={() => budgetEditor(actions, project)}>Nueva revisión</button>
        {budget && <button disabled={editsLocked || budget.status === 'closed'} onClick={() => subBudgetEditor(actions, project, budget)}>Nuevo subpresupuesto</button>}
      </div>
    </section>
  );
}

interface WorkBrowserProps {
  actions: ProjectActions;
  active?: Project;
  budget?: Budget;
  sub?: SubBudget;
  showBudget: () => void;
  visibleProjects: Project[];
  folder: Id;
  filter: (id: Id) => void;
  revealFolder: (id: Id) => void;
}

export function WorkBrowser({ actions, active, budget, sub, showBudget, visibleProjects, folder, filter, revealFolder }: WorkBrowserProps) {
  const { select } = actions;

  function openBudget(project: Project) {
    if (project.id !== active?.id) select({ project: project.id });
    showBudget();
  }

  return (
    <div className="work-browser">
      <ProjectFolders actions={actions} folder={folder} filter={filter} />
      <section className="panel workspace-view works-panel" aria-labelledby="works-heading">
        <header className="panel-title"><h2 id="works-heading">Proyectos</h2></header>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Lista de obras">
          <table aria-label="Obras guardadas">
            <thead><tr><th scope="col">Nombre</th><th scope="col">Cliente</th><th scope="col">Ubicación</th><th scope="col">Acciones</th></tr></thead>
            <tbody>
              {visibleProjects.map((project) => <tr key={project.id} className={active?.id === project.id ? 'selected' : undefined}>
                <td><button className="text-button" aria-pressed={active?.id === project.id}
                  onClick={() => { if (active?.id !== project.id) select({ project: project.id }); }}>{project.name}</button></td>
                <td>{project.client || '—'}</td><td>{project.location || '—'}</td>
                <td className="table-actions"><button onClick={() => projectEditor(actions, project)}>Editar</button>
                  <button onClick={() => copyProject(actions, project, revealFolder)} aria-label={`Copiar obra ${project.name}`}>Copiar obra</button>
                  <button onClick={() => openBudget(project)} aria-label={`Abrir presupuesto de ${project.name}`}>Abrir presupuesto</button></td>
              </tr>)}
            </tbody>
          </table>
          {!visibleProjects.length && <p className="empty">{folder ? 'No hay obras en esta carpeta.' : 'Crea una obra para empezar su presupuesto.'}</p>}
        </div>
      </section>
      <ProjectSubBudgets actions={actions} active={active} budget={budget} sub={sub} showBudget={showBudget} />
    </div>
  );
}

function RevisionActions({ actions, project, budget }: { actions: ProjectActions; project?: Project; budget?: Budget }) {
  const closed = budget?.status === 'closed';
  const pending = budget && actions.isRecalculationPending(budget.id);
  return (
    <div className="view-tools revision-tools" role="group" aria-label="Administración de revisiones">
      <RevisionSelect actions={actions} project={project} budget={budget} />
      {project && <button onClick={() => budgetEditor(actions, project)}>Nueva revisión</button>}
      {project && budget && <>
        <button disabled={closed} onClick={() => budgetEditor(actions, project, budget)}>Editar revisión</button>
        <button onClick={() => budgetEditor(actions, project, budget, true)}>Duplicar</button>
        <button disabled={closed || pending} title={pending ? 'Usa Recalcular todo antes de cerrar la revisión.' : undefined}
          onClick={() => closeBudget(actions, project, budget)}>Cerrar revisión</button>
        <button disabled={closed} onClick={() => subBudgetEditor(actions, project, budget)}>Nuevo subpresupuesto</button>
      </>}
    </div>
  );
}

function ProjectSubBudgets({ actions, active, budget, sub, showBudget }: Pick<WorkBrowserProps, 'actions' | 'active' | 'budget' | 'sub' | 'showBudget'>) {
  function selectSub(id: Id) {
    if (active && budget && id !== sub?.id) actions.select({ project: active.id, budget: budget.id, sub: id });
  }

  return (
    <section className="panel workspace-view sub-budgets-panel" aria-labelledby="sub-budgets-heading">
      <header className="panel-title"><h2 id="sub-budgets-heading">Subpresupuestos</h2><span title={active?.name}>{active?.name}</span></header>
      <RevisionActions actions={actions} project={active} budget={budget} />
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Lista de subpresupuestos">
        <table aria-label="Subpresupuestos de la revisión">
          <thead><tr><th scope="col">Nombre</th><th scope="col">Acciones</th></tr></thead>
          <tbody>
            {active && budget?.sub_budgets.map((item) => <tr key={item.id} className={item.id === sub?.id ? 'selected' : undefined}>
              <td><button className="text-button" aria-pressed={item.id === sub?.id} onClick={() => selectSub(item.id)}>{item.name}</button></td>
              <td className="table-actions"><button aria-label={`Abrir subpresupuesto ${item.name}`} onClick={() => { selectSub(item.id); showBudget(); }}>Abrir</button>
                <button disabled={budget.status === 'closed'} aria-label={`Editar subpresupuesto ${item.name}`}
                  onClick={() => subBudgetEditor(actions, active, budget, item)}>Editar subpresupuesto</button></td>
            </tr>)}
          </tbody>
        </table>
        {!active && <p className="empty">Selecciona una obra para consultar sus subpresupuestos.</p>}
        {active && !budget && <p className="empty">Crea una revisión para añadir subpresupuestos.</p>}
        {budget && !budget.sub_budgets.length && <p className="empty">
          {budget.status === 'closed' ? 'Esta revisión cerrada no contiene subpresupuestos.' : 'Añade un subpresupuesto a esta revisión.'}
        </p>}
      </div>
    </section>
  );
}
