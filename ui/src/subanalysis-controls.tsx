import { useState } from 'react';
import type { Budget, Id } from './model';
import { activeAnalysisPath } from './subanalysis';

export function useSubanalysis(budget: Budget, root: Id | null | undefined) {
  const [path, setPath] = useState<Id[]>([]);
  const active = activeAnalysisPath(budget.analyses, root, path);
  const analysis = budget.analyses.find(entry => entry.id === active.at(-1));
  function enter(id: Id) { if (analysis?.components.some(c => c.sub_analysis_id === id)) setPath([...active.slice(1), id]); }
  function back() { setPath(active.slice(1, -1)); }
  return { analysis, path: active, enter, back };
}
