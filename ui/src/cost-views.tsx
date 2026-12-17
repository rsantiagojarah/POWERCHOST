import type { OpenDialog } from './dialog';
import { amount, type Budget, type BudgetTotals, type EditBudget } from './model';

export { ResourceCatalog } from './resource-catalog';

export function CostSummary({ budget, totals, editBudget, open }: {
  budget: Budget;
  totals?: BudgetTotals;
  editBudget: EditBudget;
  open: OpenDialog;
}) {
  const concepts: [string, string | undefined, string | undefined][] = [
    ['Costo directo', undefined, totals?.direct_cost],
    ['Gastos generales', budget.footer.overhead_percent, totals?.overhead],
    ['Utilidad', budget.footer.profit_percent, totals?.profit],
    ['Subtotal', undefined, totals?.subtotal],
    [budget.direct_administration ? 'IGV incluido en los insumos' : 'Impuesto', budget.footer.tax_percent,
      budget.direct_administration ? undefined : totals?.tax],
    ['Total del presupuesto', undefined, totals?.total],
  ];

  function editFooter() {
    open({
      title: 'Editar pie de presupuesto',
      fields: [
        { name: 'overhead_percent', label: 'Gastos generales (%)', value: budget.footer.overhead_percent, decimals: 6 },
        { name: 'profit_percent', label: 'Utilidad (%)', value: budget.footer.profit_percent, decimals: 6 },
        { name: 'tax_percent', label: budget.direct_administration ? 'IGV de insumos (%)' : 'Impuesto (%)',
          value: budget.footer.tax_percent, decimals: 6 },
      ],
      apply: ({ overhead_percent, profit_percent, tax_percent }) => editBudget((current) => {
        current.footer = { overhead_percent, profit_percent, tax_percent };
      }),
    });
  }

  return (
    <section className="panel workspace-view">
      <header className="panel-title"><h2>Pie de presupuesto</h2><span>{budget.name}</span></header>
      <div className="view-tools"><button disabled={budget.status === 'closed'} onClick={editFooter}>Editar porcentajes</button></div>
      <div className="table-scroll footer-table">
        <table aria-label="Conceptos del pie de presupuesto">
          <thead><tr><th>Concepto</th><th className="numeric">Tasa</th><th className="numeric">Importe ({budget.currency})</th></tr></thead>
          <tbody>{concepts.map(([label, rate, total]) => (
            <tr key={label}><th scope="row">{label}</th><td className="numeric">{rate === undefined ? '—' : `${amount(rate, 0)} %`}</td>
              <td className="numeric">{amount(total)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
