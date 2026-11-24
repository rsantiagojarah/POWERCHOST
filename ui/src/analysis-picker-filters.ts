import { useState } from 'react';
import type { Id } from './model';

type FilterValues = { code: string; description: string; unit: string; productivity: string; group?: string };
const emptyFilters: FilterValues = { code: '', description: '', unit: '', productivity: '' };
export type AnalysisFilter = keyof FilterValues;

export interface AnalysisPickerFilters {
  values: Readonly<FilterValues>;
  update: (name: AnalysisFilter, value: string) => void;
}

export function useAnalysisPickerFilters(budgetId?: Id): AnalysisPickerFilters {
  const [byBudget, setByBudget] = useState(() => new Map<Id, FilterValues>());
  return {
    values: (budgetId === undefined ? undefined : byBudget.get(budgetId)) ?? emptyFilters,
    update(name, value) {
      if (budgetId === undefined) return;
      setByBudget((current) => {
        const next = new Map(current);
        next.set(budgetId, { ...(current.get(budgetId) ?? emptyFilters), [name]: value });
        return next;
      });
    },
  };
}
