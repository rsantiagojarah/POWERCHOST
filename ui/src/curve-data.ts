import type { PlanningOptions, PlanningReport } from './schedule-api';

export interface CurveSeries {
  id: string;
  name: string;
  settings: PlanningOptions;
}

export interface Presentation {
  id: string;
  name: string;
  unit: 'HH' | 'money';
  settings: PlanningOptions;
  series: CurveSeries[];
  deleted?: boolean;
}

export interface CurvePoint {
  date: string;
  start: boolean;
  time: number;
  percent: string;
  cumulative: string;
}

export interface PlottedSeries extends CurveSeries {
  points: CurvePoint[];
}

export interface CurveRow {
  date: string;
  start: boolean;
  time: number;
  points: (CurvePoint | undefined)[];
}

const day = 86_400_000;
const midnight = (date: string) => Date.parse(date + 'T00:00:00Z');

export function curvePoints(report: PlanningReport): CurvePoint[] {
  const first = report.periods[0];
  if (!first) return [];
  const origin = { date: first.start, start: true, time: midnight(first.start), percent: '0', cumulative: '0' };
  return [origin, ...report.periods.map(({ finish }, index) => ({
    date: finish, start: false, time: midnight(finish) + day - 1,
    percent: report.percent[index] ?? '', cumulative: report.cumulative[index] ?? '',
  }))];
}

export function curveRows(series: PlottedSeries[]): CurveRow[] {
  const byTime = new Map<number, CurveRow>();
  series.forEach(({ points }, index) => {
    for (const { date, start, time, ...values } of points) {
      let row = byTime.get(time);
      if (!row) {
        row = { date, start, time, points: Array.from({ length: series.length }) };
        byTime.set(time, row);
      }
      row.points[index] = { date, start, time, ...values };
    }
  });
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export function cutLabel(settings: PlanningOptions) {
  const modes: Record<PlanningOptions['mode'], string> = {
    theory: `Cada ${settings.period_days} días`, month: 'Fin de mes',
    fixed: `Día ${settings.fixed_day} de cada mes`, twice: `Día ${settings.second_day} y fin de mes`,
    weekday: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][settings.weekday - 1] ?? 'Semanal',
    custom: settings.ignore_cuts ? `Cada ${settings.period_days} días` : 'Cortes exclusivos',
  };
  const cuts = settings.ignore_cuts ? [] : settings.cut_dates;
  return [modes[settings.mode], ...cuts.map(value => value.split('-').reverse().join('/'))].join(' · ');
}

export function curveWorkbook(report: PlanningReport, presentation: Presentation, series: PlottedSeries[]): PlanningReport {
  const columns = ['Fecha de corte',
    ...series.map(item => `${item.name} · ${cutLabel(item.settings)} (%)`),
    ...series.map(item => `${item.name} · Acumulado (${report.unit})`)];
  const rows = curveRows(series).map(row => ({
    kind: 'item', depth: 0,
    cells: [row.date, ...row.points.map(point => point?.percent ?? ''), ...row.points.map(point => point?.cumulative ?? '')],
  }));
  return { ...report, title: `${report.title} · ${presentation.name}`, columns, rows, curve: true, curveSeriesCount: series.length };
}

function builtInPresentation(unit: Presentation['unit'], settings: PlanningOptions): Presentation {
  const { mode, period_days, fixed_day, second_day, weekday, cut_dates, ignore_cuts } = settings;
  const dates = ignore_cuts ? [] : [...cut_dates].sort();
  const reference = { theory: period_days, month: 0, fixed: fixed_day, twice: second_day, weekday, custom: ignore_cuts ? period_days : 0 };
  const isThirty = mode === 'theory' && period_days === 30 && !dates.length;
  const suffix = isThirty ? '' : `-${mode}-${reference[mode]}${dates.length ? '-' + dates.join(',') : ''}`;
  const id = `programada-${unit}${suffix}`;
  const label = isThirty ? '30 días' : cutLabel({ ...settings, cut_dates: [] });
  const name = `Programada · ${label}${dates.length && mode !== 'custom' ? ' y cortes personalizados' : ''}`;
  return { id, name, unit, settings, series: [{ id, name: 'Programada', settings }] };
}

export function builtInPresentations(unit: Presentation['unit'], settings: PlanningOptions): Presentation[] {
  const standard = { ...settings, period_days: 30, cut_dates: [], ignore_cuts: false };
  const variants = [settings, { ...standard, mode: 'theory' } as const, { ...standard, mode: 'month' } as const];
  const defaults = variants.map(reference => builtInPresentation(unit, reference));
  return defaults.filter((presentation, index) => defaults.findIndex(item => item.id === presentation.id) === index);
}

export function cutKey(settings: PlanningOptions): string {
  const key = {
    mode: settings.mode,
    period_days: settings.mode === 'theory' || settings.mode === 'custom' ? settings.period_days : 0,
    fixed_day: settings.mode === 'fixed' ? settings.fixed_day : 0,
    second_day: settings.mode === 'twice' ? settings.second_day : 0,
    weekday: settings.mode === 'weekday' ? settings.weekday : 0,
    cut_dates: settings.ignore_cuts ? [] : [...settings.cut_dates].sort(),
    ignore_cuts: settings.mode === 'custom' && settings.ignore_cuts,
    labor: settings.labor,
    material: settings.material,
    equipment: settings.equipment,
  };
  return JSON.stringify(key);
}
