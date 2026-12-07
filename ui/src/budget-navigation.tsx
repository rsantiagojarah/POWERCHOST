import type { Id, SubBudget } from './model';

export function BudgetToolbar({ recalculate, showResources, showSummary }: {
  recalculate?: () => void;
  showResources?: () => void;
  showSummary?: () => void;
}) {
  return (
    <div className="view-tools budget-toolbar" role="toolbar" aria-label="Herramientas del presupuesto">
      {recalculate && <button type="button" title="F5" onClick={recalculate}>Recalcular todo</button>}
      {showResources && <button type="button" onClick={showResources}>Insumos</button>}
      {showSummary && <button type="button" onClick={showSummary}>Pie de presupuesto</button>}
    </div>
  );
}

export function SubBudgetNavigation({ subBudgets, active, select }: {
  subBudgets: SubBudget[];
  active: Id;
  select: (id: Id) => void;
}) {
  return (
    <nav className="sub-budget-tabs" aria-label="Subpresupuestos">
      {subBudgets.map(({ id, name }) => (
        <button key={id} type="button" title={name} aria-current={id === active ? 'page' : undefined}
          onClick={() => select(id)}>{name}</button>
      ))}
    </nav>
  );
}
