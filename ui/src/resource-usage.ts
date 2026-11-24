import { useEffect, useState } from 'react';
import { describeError, previewResourceUsage } from './bridge';
import type { Budget, Resource, ResourceUsage } from './model';

interface UsageResult {
  budget: Budget;
  resources: Resource[];
  subId: string;
  rows?: Map<string, ResourceUsage>;
  error?: string;
}

export function useResourceUsage(budget: Budget | undefined, resources: Resource[], subId: string | undefined) {
  const [result, setResult] = useState<UsageResult>();
  useEffect(() => {
    if (!budget || subId === undefined) return;
    let active = true;
    const scope = { budget, resources, subId };
    void previewResourceUsage(budget, resources, subId).then(
      (rows) => {
        if (active) setResult({ ...scope, rows: new Map(rows.map((row) => [row.resource_id, row])) });
      },
      (error: unknown) => {
        if (active) setResult({ ...scope, error: describeError(error) });
      },
    );
    return () => { active = false; };
  }, [budget, resources, subId]);

  return result && result.budget === budget && result.resources === resources && result.subId === subId ? result : undefined;
}
