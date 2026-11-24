import { invoke, selectExcelPath } from './bridge';
import type { Decimal, Id } from './model';

export interface BudgetVersion {
  budget_id: Id;
  expected_revision: number;
}

export interface Schedule {
  budget_id: Id;
  tasks: ScheduleTask[];
}

export interface ScheduleTask {
  node_id: Id;
  start: string;
  finish: string;
  duration_minutes: number;
  days: { date: string; minutes: number }[];
}

export interface CalendarOptions {
  period_days: number;
  cut_dates: string[];
}

export interface CalendarPreview {
  periods: { start: string; finish: string; days: number }[];
  rows: { code: string; name: string; unit: string; quantity: Decimal; unit_price: Decimal; partial: Decimal; values: Decimal[] }[];
  summary: { label: string; total: Decimal; values: Decimal[] }[];
}

export interface FormulaDefinition {
  name: string;
  sub_budget_ids: Id[];
  groups: { representative: string; members: string[] }[];
  monomials: { symbol: string; indices: string[] }[];
  overhead_profit_index: string | null;
}

type IndexIncidence = { index: string; amount: Decimal; percent: Decimal };

export interface FormulaResult {
  raw: IndexIncidence[];
  grouped: IndexIncidence[];
  monomials: { symbol: string; indices: string[]; amount: Decimal; coefficient: Decimal }[];
  total_coefficient: Decimal;
}

export interface FormulaEntry { id: Id; definition: FormulaDefinition }
export interface FormulaDefinitions { version: number; entries: FormulaEntry[] }

export const exportProjectSchedule = (context: BudgetVersion) => invoke<void>('export_project_schedule', { ...context });
export const importProjectSchedule = (context: BudgetVersion) => invoke<Schedule>('import_project_schedule', { ...context });
export const loadProjectSchedule = (context: BudgetVersion) => invoke<Schedule | null>('load_project_schedule', { ...context });
export const previewCalendar = (context: BudgetVersion, options: CalendarOptions) =>
  invoke<CalendarPreview>('preview_calendar', { ...context, options });

export async function exportCalendar(context: BudgetVersion, options: CalendarOptions, budgetName: string): Promise<boolean> {
  const path = await selectExcelPath(`Calendario valorizado - ${budgetName}`);
  if (!path) return false;
  await invoke('export_calendar', { ...context, options, path });
  return true;
}

export const calculateFormula = (context: BudgetVersion, definition: FormulaDefinition) =>
  invoke<FormulaResult>('calculate_formula', { ...context, definition });
export const loadFormulaDefinitions = (context: BudgetVersion) =>
  invoke<FormulaDefinitions>('load_formula_definitions', { ...context });
export const saveFormulaDefinitions = (context: BudgetVersion, expected_version: number, entries: FormulaEntry[]) =>
  invoke<FormulaDefinitions>('save_formula_definitions', { ...context, expected_version, entries });
