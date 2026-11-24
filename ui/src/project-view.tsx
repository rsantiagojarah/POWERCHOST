import { useState } from 'react';
import type { Budget, Project, SubBudget } from './model';
import { budgetEditor, closeBudget, copyProject, folderEditor, projectEditor, subBudgetEditor, type ProjectActions } from './project-actions';

export function ProjectNavigation({ actions, project, budget, sub, editsLocked }: {
  actions: ProjectActions;
  project?: Project;
  budget?: Budget;
  sub?: SubBudget;
  editsLocked: boolean;
}) {
  if (!project) return null;
  return (
    <section className="context-bar" aria-label="Obra y presupuesto activos">
      <label>Obra
        <select value={project.id} onChange={(event) => actions.select({ project: event.target.value })}>
          {actions.data.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label>Revisión
        <select value={budget?.id ?? ''} onChange={(event) => actions.select({ project: project.id, budget: event.target.value })}>
          {!project.budgets.length && <option value="">Sin revisiones</option>}
          {project.budgets.map((item) => <option key={item.id} value={item.id}>{item.name}{item.status === 'closed' ? ' · Cerrada' : ''}</option>)}
        </select>
      </label>
      <label>Subpresupuesto
        <select disabled={!budget} value={sub?.id ?? ''} onChange={(event) => actions.select({ project: project.id, budget: budget?.id, sub: event.target.value })}>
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

export function WorkBrowser({ actions, active, budget, sub, showBudget }: {
  actions: ProjectActions;
  active?: Project;
  budget?: Budget;
  sub?: SubBudget;
  showBudget: () => void;
}) {
  const [folder, setFolder] = useState('');
  const { data, select } = actions;
  const visible = data.projects.filter((project) => !folder || project.folder_id === folder);

  function openBudget(project: Project, revision?: Budget) {
    select({ project: project.id, budget: revision?.id });
    showBudget();
  }

  function revealCopy(destination: string) {
    setFolder((current) => current ? destination : current);
  }

  return (
    <div className="work-browser">
      <section className="panel workspace-view works-panel">
        <header className="panel-title"><h2>Obras</h2></header>
        <div className="view-tools">
          <button className="primary" onClick={() => projectEditor(actions)}>Nueva obra</button>
          <button onClick={() => folderEditor(actions)}>Nueva carpeta</button>
          <select aria-label="Filtrar obras por carpeta" value={folder} onChange={(event) => setFolder(event.target.value)}>
            <option value="">Todas las carpetas</option>
            {data.folders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div className="table-scroll">
          <table aria-label="Obras guardadas">
            <thead><tr><th>Nombre</th><th>Cliente</th><th>Ubicación</th><th>Acciones</th></tr></thead>
            <tbody>
              {visible.map((project) => <tr key={project.id} className={active?.id === project.id ? 'selected' : undefined}>
                <td><button className="text-button" onClick={() => select({ project: project.id })}>{project.name}</button></td>
                <td>{project.client || '—'}</td><td>{project.location || '—'}</td>
                <td className="table-actions"><button onClick={() => projectEditor(actions, project)}>Editar</button>
                  <button onClick={() => copyProject(actions, project, revealCopy)} aria-label={`Copiar obra ${project.name}`}>Copiar obra</button>
                  <button onClick={() => openBudget(project)} aria-label={`Abrir presupuesto de ${project.name}`}>Abrir presupuesto</button></td>
              </tr>)}
            </tbody>
          </table>
          {!visible.length && <p className="empty">{folder ? 'No hay obras en esta carpeta.' : 'Crea una obra para empezar su presupuesto.'}</p>}
        </div>
      </section>
      {active && <section className="panel workspace-view revisions-panel">
        <header className="panel-title"><h2>Revisiones</h2><span>{active.name}</span></header>
        <div className="view-tools"><button onClick={() => budgetEditor(actions, active)}>Nueva revisión</button></div>
        <div className="table-scroll">
          <table aria-label="Revisiones del presupuesto">
            <thead><tr><th>Nombre</th><th>Moneda</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {active.budgets.map((item) => <tr key={item.id} className={item.id === budget?.id ? 'selected' : undefined}>
                <td><button className="text-button" onClick={() => select({ project: active.id, budget: item.id })}>{item.name}</button></td>
                <td>{item.currency}</td><td>{item.status === 'closed' ? 'Cerrada' : 'Borrador'}</td>
                <td className="table-actions"><button onClick={() => openBudget(active, item)}>Abrir</button>
                  <button disabled={item.status === 'closed'} onClick={() => budgetEditor(actions, active, item)}>Editar</button>
                  <button onClick={() => budgetEditor(actions, active, item, true)}>Duplicar</button>
                  <button disabled={item.status === 'closed' || actions.isRecalculationPending(item.id)}
                    title={actions.isRecalculationPending(item.id) ? 'Usa Recalcular todo antes de cerrar la revisión.' : undefined}
                    onClick={() => closeBudget(actions, active, item)}>Cerrar revisión</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {budget && sub && <div className="view-tools"><span>Subpresupuesto activo · {sub.name}</span>
          <button disabled={budget.status === 'closed'} onClick={() => subBudgetEditor(actions, active, budget, sub)}>Editar subpresupuesto</button></div>}
      </section>}
    </div>
  );
}
