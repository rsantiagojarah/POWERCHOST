import type { ReactNode } from 'react';
import type { Budget, Project, SubBudget } from './model';

const tabs = [
  { id: 'works', label: 'Principal' },
  { id: 'budget', label: 'Subpresupuesto' },
  { id: 'formula', label: 'Fórmula polinómica' },
  { id: 'schedule', label: 'Programación' },
] as const;

export type WorkPage = typeof tabs[number]['id'] | 'resources' | 'summary';

export function WorkTabs({ page, disabled, show }: { page: WorkPage; disabled: boolean; show: (page: WorkPage) => void }) {
  const active = page === 'resources' || page === 'summary' ? 'budget' : page;
  return (
    <nav className="main-tabs" aria-label="Vistas de trabajo">
      {tabs.map(({ id, label }) => <button key={id} type="button" disabled={disabled}
        aria-current={id === active ? 'page' : undefined} onClick={() => show(id)}>{label}</button>)}
    </nav>
  );
}

export function WorkHeader({ project, budget, sub, directCost, actions }: {
  project?: Project;
  budget?: Budget;
  sub?: SubBudget;
  directCost?: { label: string; value: string };
  actions: ReactNode;
}) {
  const status = budget?.status === 'closed' ? ' · Cerrada' : '';
  return (
    <header className="titlebar">
      <h1>PowerChost</h1>
      <div className="work-title">
        <span title={project?.name}>{project ? `Obra · ${project.name}` : 'Presupuestos de obra'}</span>
        {budget && <span title={`${budget.name}${status}`}>Revisión · {budget.name}{status}</span>}
        {sub && <span title={sub.name}>Subpresupuesto · {sub.name}</span>}
        {directCost && <span className="work-direct-cost" title={`${directCost.label} · ${directCost.value}`}>
          {directCost.label} · <strong>{directCost.value}</strong>
        </span>}
      </div>
      <div className="title-actions">{actions}</div>
    </header>
  );
}

export function WorkStatus({ message, error, cost }: { message: string; error: boolean; cost?: string }) {
  return (
    <footer className="status-bar" aria-live="polite">
      <span className={error ? 'error-text' : undefined}>{message}</span>
      {cost && <span className="status-cost">{cost}</span>}
    </footer>
  );
}
