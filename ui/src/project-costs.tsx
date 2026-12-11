import { amount, type Budget, type BudgetTotals, type Project, type Resource } from './model';
import { useCalculation, type RecalculationSnapshot } from './workspace';

export function ProjectAmount({ project, resources, active, budget, totals, totalsLabel, recalculations }: {
  project: Project; resources: Resource[]; active: boolean; budget?: Budget; totals?: BudgetTotals; totalsLabel?: string;
  recalculations: ReadonlyMap<Budget['id'], RecalculationSnapshot>;
}) {
  const revision = active ? budget : project.budgets[0];
  const pending = revision && recalculations.get(revision.id);
  const { calculation } = useCalculation(active || pending?.preview ? undefined : pending?.budget ?? revision, pending?.resources ?? resources);
  const preview = pending?.preview ?? calculation?.preview;
  const value = active ? totals?.total : preview?.totals.total;
  const label = active ? totalsLabel : pending ? 'Importes anteriores · Recálculo pendiente' :
    preview?.issues.length ? 'Importe provisional' : calculation?.error;
  return <span title={[revision?.name, label].filter(Boolean).join(' · ')}>
    {value === undefined ? '—' : `${revision?.currency ?? ''} ${amount(value)}`}
    {label && <span aria-label={label}> *</span>}
  </span>;
}
