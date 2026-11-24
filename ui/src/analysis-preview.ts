import { useEffect, useState } from 'react';
import { describeError, previewAnalysis } from './bridge';
import type { AnalysisTotals, Budget, BudgetIssue, Id, Resource } from './model';

interface AnalysisPreviewView {
  totals?: AnalysisTotals;
  issues?: BudgetIssue[];
  error?: string;
}

interface PreviewResult {
  budget: Budget;
  resources: Resource[];
  id: Id;
  view: AnalysisPreviewView;
}

export function useAnalysisPreview(budget: Budget, resources: Resource[], id: Id | undefined,
  totals?: AnalysisTotals[], issues?: BudgetIssue[]): AnalysisPreviewView {
  const [result, setResult] = useState<PreviewResult>();
  const calculated = totals?.find((item) => item.id === id);
  const pendingId = calculated ? undefined : id;

  useEffect(() => {
    if (pendingId === undefined) return;
    let current = true;
    const finish = (view: AnalysisPreviewView) => {
      if (current) setResult({ budget, resources, id: pendingId, view });
    };
    void previewAnalysis(budget, resources, pendingId)
      .then(finish, (error: unknown) => finish({ error: describeError(error) }));
    return () => { current = false; };
  }, [budget, pendingId, resources]);

  if (calculated) return {
    totals: calculated, issues: issues?.filter((item) => item.analysis_id === id && item.kind !== 'quantity'),
  };
  return result?.budget === budget && result.resources === resources && result.id === id ? result.view : {};
}
