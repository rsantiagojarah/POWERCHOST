import { useState } from 'react';
import { amount, type Budget, type BudgetTotals, type Id, type Project, type SubBudget } from './model';
import { budgetEditor, closeBudget, projectEditor, subBudgetEditor, type ProjectActions } from './project-actions';
import { ProjectFolders } from './project-folders';
import { ProjectAmount } from './project-costs';
import { ProjectSubBudgets } from './project-sub-budgets';
import type { RecalculationSnapshot } from './workspace';
import { ProjectTransferTools, type BrowserClipboardState } from './project-transfer-tools';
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
  totals?: BudgetTotals;
  totalsLabel?: string;
  recalculations: ReadonlyMap<Id, RecalculationSnapshot>;
  clipboard: BrowserClipboardState;
}

export function WorkBrowser({ actions, active, budget, sub, showBudget, visibleProjects, folder, filter, revealFolder, totals, totalsLabel, recalculations, clipboard }: WorkBrowserProps) {
  const { select } = actions;
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const projects = visibleProjects.filter((project) =>
    [project.name, project.client, project.location, project.group_number == null ? '' : String(project.group_number).padStart(4, '0')]
      .some((value) => value.toLocaleLowerCase().includes(query)));

  function openBudget(project: Project) {
    if (project.id !== active?.id) select({ project: project.id });
    showBudget();
  }

  return (
    <div className="work-browser">
      <ProjectFolders actions={actions} folder={folder} filter={filter} />
      <section className="browser-section works-panel" aria-labelledby="works-heading">
        <div className="panel workspace-view browser-main">
        <header className="panel-title"><h2 id="works-heading">Proyectos</h2><span>{projects.length} {projects.length === 1 ? 'obra' : 'obras'}</span></header>
        <div className="view-tools project-tools" role="toolbar" aria-label="Herramientas de proyectos">
          <button onClick={() => projectEditor(actions)}><span className="tool-symbol" aria-hidden="true">＋</span>Nuevo</button>
          <button disabled={!active} onClick={() => active && projectEditor(actions, active)}>Editar datos</button>
          <label className="project-search"><span>Buscar</span><input type="search" aria-label="Buscar obras" placeholder="Nombre, código o cliente"
            value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Lista de obras">
          <table className="projects-grid" aria-label="Obras guardadas">
            <colgroup><col className="project-code" /><col /><col className="project-client" /><col className="project-amount" /></colgroup>
            <thead><tr><th scope="col">Código</th><th scope="col">Proyecto</th><th scope="col">Cliente</th><th scope="col" className="numeric">Total</th></tr></thead>
            <tbody>
              {projects.map((project) => <tr key={project.id} className={active?.id === project.id ? 'selected' : undefined}
                onClick={() => { if (active?.id !== project.id) select({ project: project.id }); }} onDoubleClick={() => openBudget(project)}>
                <td className="numeric">{project.group_number == null ? '—' : String(project.group_number).padStart(4, '0')}</td>
                <td title={[project.name, project.location].filter(Boolean).join(' · ')}><button className="text-button project-name" aria-pressed={active?.id === project.id}
                  onClick={() => { if (active?.id !== project.id) select({ project: project.id }); }}><span className="document-symbol" aria-hidden="true" />{project.name}</button></td>
                <td title={project.client}>{project.client || '—'}</td>
                <td className="numeric"><ProjectAmount project={project} resources={actions.data.resources}
                  active={active?.id === project.id} budget={budget} totals={totals} totalsLabel={totalsLabel} recalculations={recalculations} /></td>
              </tr>)}
            </tbody>
          </table>
          {!visibleProjects.length && <p className="empty">{folder ? 'No hay obras en esta carpeta.' : 'Crea una obra para empezar su presupuesto.'}</p>}
          {visibleProjects.length > 0 && !projects.length && <p className="empty">No hay obras que coincidan con la búsqueda.</p>}
          </div>
        <div className="project-costs" aria-label="Resumen de costos de la revisión">
          <div className="project-revision-context">
            <RevisionActions actions={actions} project={active} budget={budget} />
            <span>{budget ? `${budget.name} · ${budget.currency}` : 'Sin revisión seleccionada'}{totalsLabel && ` · ${totalsLabel}`}</span>
          </div>
          <dl><div><dt>Costo directo</dt><dd>{amount(totals?.direct_cost)}</dd></div>
            <div><dt>Subtotal</dt><dd>{amount(totals?.subtotal)}</dd></div>
            <div><dt>Costo total</dt><dd>{amount(totals?.total)}</dd></div></dl>
        </div>
        </div>
        <aside className="project-side-tools" aria-label="Acciones de la obra seleccionada">
            <ProjectTransferTools actions={actions} active={active} folder={folder} clipboard={clipboard} reveal={revealFolder} />
            <button disabled={!active} aria-label={active ? `Abrir presupuesto de ${active.name}` : 'Abrir presupuesto'}
              onClick={() => active && openBudget(active)}>Abrir presupuesto</button>
            {clipboard.message && <small className="clipboard-status" role="status" title={clipboard.message}>{clipboard.message}</small>}
          </aside>
      </section>
      <ProjectSubBudgets actions={actions} active={active} budget={budget} sub={sub} showBudget={showBudget}
        resources={actions.data.resources} recalculation={budget ? recalculations.get(budget.id) : undefined} clipboard={clipboard} />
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
      </>}
    </div>
  );
}
