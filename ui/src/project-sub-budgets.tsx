import type { Budget, Id, Project, Resource, SubBudget } from './model';
import { subBudgetEditor, type ProjectActions } from './project-actions';
import { SubBudgetAmounts } from './sub-budget-costs';
import type { RecalculationSnapshot } from './workspace';
import { SubTransferTools, type BrowserClipboardState } from './project-transfer-tools';

export function ProjectSubBudgets({ actions, active, budget, sub, resources, recalculation, showBudget, clipboard }: {
  actions: ProjectActions; active?: Project; budget?: Budget; sub?: SubBudget; resources: Resource[];
  recalculation?: RecalculationSnapshot; showBudget: () => void;
  clipboard: BrowserClipboardState;
}) {
  function selectSub(id: Id) {
    if (active && budget && id !== sub?.id) actions.select({ project: active.id, budget: budget.id, sub: id });
  }
  function openSub(id: Id) { selectSub(id); showBudget(); }
  const editable = Boolean(active && budget?.status === 'draft');
  return <section className="browser-section sub-budgets-panel" aria-labelledby="sub-budgets-heading">
    <div className="panel workspace-view browser-main">
      <header className="panel-title"><h2 id="sub-budgets-heading">Subpresupuestos</h2><span title={active?.name}>{active?.name}</span></header>
      <div className="view-tools" role="toolbar" aria-label="Herramientas de subpresupuestos">
        <button disabled={!editable} aria-label="Nuevo subpresupuesto"
          onClick={() => active && budget && subBudgetEditor(actions, active, budget)}><span className="tool-symbol" aria-hidden="true">＋</span>Nuevo</button>
        <button disabled={!editable || !sub} aria-label={sub ? `Editar subpresupuesto ${sub.name}` : 'Editar subpresupuesto'}
          onClick={() => active && budget && sub && subBudgetEditor(actions, active, budget, sub)}>Editar datos</button>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Lista de subpresupuestos">
        <table className="sub-budgets-grid" aria-label="Subpresupuestos de la revisión">
          <colgroup><col className="sub-code" /><col /><col className="sub-amount" /><col className="sub-amount" /></colgroup>
          <thead><tr><th scope="col">Código</th><th scope="col">Subpresupuesto</th><th scope="col" className="numeric">C. directo</th><th scope="col" className="numeric">Total</th></tr></thead>
          <tbody>{active && budget?.sub_budgets.map((item, index) => <tr key={item.id}
            className={item.id === sub?.id ? 'selected' : undefined} onClick={() => selectSub(item.id)} onDoubleClick={() => openSub(item.id)}>
            <td className="code">{String(index + 1).padStart(2, '0')}</td>
            <td title={item.name}><button className="text-button sub-budget-name" aria-pressed={item.id === sub?.id}
              onClick={(event) => { event.stopPropagation(); selectSub(item.id); }}>{item.name}</button></td>
            <SubBudgetAmounts budget={budget} subId={item.id} resources={resources} recalculation={recalculation} />
          </tr>)}</tbody>
        </table>
        {!active && <p className="empty">Selecciona una obra para consultar sus subpresupuestos.</p>}
        {active && !budget && <p className="empty">Crea una revisión para añadir subpresupuestos.</p>}
        {budget && !budget.sub_budgets.length && <p className="empty">
          {budget.status === 'closed' ? 'Esta revisión cerrada no contiene subpresupuestos.' : 'Añade un subpresupuesto a esta revisión.'}
        </p>}
      </div>
    </div>
    <aside className="project-side-tools sub-budget-side-tools" aria-label="Acciones del subpresupuesto seleccionado">
      <SubTransferTools actions={actions} active={active} budget={budget} sub={sub} clipboard={clipboard} />
      <hr />
      <button disabled={!active || !budget || !sub} aria-label={sub ? `Abrir subpresupuesto ${sub.name}` : 'Abrir subpresupuesto'}
        onClick={() => sub && openSub(sub.id)}>Abrir presupuesto</button>
    </aside>
  </section>;
}
