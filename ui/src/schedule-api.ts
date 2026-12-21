import { invoke, selectExcelPath } from './bridge';
import type { Budget, Project } from './model';
import type { BudgetVersion, Schedule } from './planning-api';
import type { Presentation } from './schedule-output';

export interface PlanningOptions {
  mode: 'theory' | 'month' | 'fixed' | 'twice' | 'weekday' | 'custom';
  period_days: number;
  fixed_day: number;
  second_day: number;
  weekday: number;
  cut_dates: string[];
  ignore_cuts: boolean;
  labor: boolean;
  material: boolean;
  equipment: boolean;
  format_bars: boolean;
}
export interface PlanningReport {
  title: string;
  columns: string[];
  rows: { kind: string; depth: number; cells: string[] }[];
  periods: { start: string; finish: string; days: number }[];
  cumulative: string[];
  percent: string[];
  unit: string;
  curve?: boolean;
  curveSeriesCount?: number;
}
export type CalendarKind = 'value' | 'hh' | 'resources' | 'quantities' | 'mixed';
export type Preferences = { crews: Record<string, number>; settings: PlanningOptions; presentations: Presentation[] };
export type Reading = { schedule: Schedule; start: string; finish: string };
export interface Timing {
  id: string; quantity: string; productivity: string; tu: string;
  duration: number | null; problem: string | null;
}
export interface Plan {
  version: number;
  preferences: Preferences;
  linked: boolean;
  stale: boolean;
  awaiting_dates: boolean;
  times: Timing[];
  reading: Reading | null;
}
export type PlanContext = BudgetVersion & { expected_version: number };

export const getPlan = (ctx: BudgetVersion) => invoke<Plan>('load_plan', { ...ctx });
export const savePlan = (ctx: PlanContext, preferences: Preferences) =>
  invoke<Plan>('save_plan', { ...ctx, preferences });
export const sendPlan = (ctx: PlanContext, update: boolean) =>
  invoke<Plan>('send_plan', { ...ctx, update });
export const readDates = (ctx: PlanContext) => invoke<Reading>('read_plan', { ...ctx });
export const acceptDates = (ctx: PlanContext, reading: Reading) =>
  invoke<Plan>('accept_plan', { ...ctx, reading });
export const getReport = (ctx: PlanContext, options: PlanningOptions, kind: CalendarKind) =>
  invoke<PlanningReport>('plan_report', { ...ctx, options, kind });

export async function exportPlanningGrid(project: Project, budget: Budget, report: PlanningReport) {
  const path = await selectExcelPath(report.title + ' - ' + budget.name);
  if (!path) return false;
  const date = (iso: string) => iso.split('-').reverse().join('/');
  const periods = new Map(report.periods.map(p => [p.finish, p]));
  const columns = report.columns.map(label => {
    const p = periods.get(label);
    if (p) return date(p.start) + ' – ' + date(p.finish) + '\n' + p.days + ' días';
    if (label === 'Total' && periods.size) return 'Total · ' + report.periods.reduce((sum, q) => sum + q.days, 0) + ' días';
    return label;
  });
  await invoke('export_planning_grid', { path, grid: {
    title: report.title, columns, rows: report.rows, curve: !!report.curve,
    curve_series_count: report.curveSeriesCount ?? 0,
    project: project.name, location: project.location, client: project.client,
    date: project.settings?.cost_date ?? '', budget: budget.name, unit: report.unit,
  } });
  return true;
}
