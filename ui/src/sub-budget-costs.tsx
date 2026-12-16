import { useMemo } from 'react';
import { amount, type Budget, type Id, type Resource } from './model';
import { useCalculation, type RecalculationSnapshot } from './workspace';
import { reachableAnalyses } from './subanalysis';

export function SubBudgetAmounts({ budget, subId, resources, recalculation }: {
  budget: Budget; subId: Id; resources: Resource[]; recalculation?: RecalculationSnapshot;
}) {
  const source = recalculation?.budget ?? budget;
  const scoped = useMemo(() => {
    const sub = source.sub_budgets.find(({ id }) => id === subId);
    if (!sub) return undefined;
    const used = reachableAnalyses(source.analyses, sub.nodes.flatMap(({ analysis_id }) => analysis_id ? [analysis_id] : []));
    return { ...source, sub_budgets: [sub], analyses: source.analyses.filter(({ id }) => used.has(id)) };
  }, [source, subId]);
  const { calculation } = useCalculation(scoped, recalculation?.resources ?? resources);
  const preview = calculation?.preview;
  const label = recalculation ? 'Importes anteriores · Recálculo pendiente' :
    preview?.issues.length ? 'Importe provisional' : calculation?.error;
  function shown(value?: string) {
    return <>{value === undefined ? '—' : `${source.currency} ${amount(value)}`}
      {label && <span aria-label={label}> *</span>}</>;
  }
  return <>
    <td className="numeric" title={label}>{shown(preview?.totals.direct_cost)}</td>
    <td className="numeric" title={label ?? 'Total con los porcentajes de esta revisión'}>{shown(preview?.totals.total)}</td>
  </>;
}
