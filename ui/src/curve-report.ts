import { useEffect, useState } from 'react';
import { describeError } from './bridge';
import { curvePoints, cutKey, type CurveSeries, type PlottedSeries } from './curve-data';
import type { PlanningOptions, PlanningReport } from './schedule-api';

export type LoadCurve = (settings: PlanningOptions) => Promise<PlanningReport>;

interface Curves {
  report: PlanningReport;
  load: LoadCurve;
  key: string;
  results: Map<string, PlanningReport>;
  errors: Map<string, string>;
}

export function useCurveReport(report: PlanningReport, settings: PlanningOptions, series: CurveSeries[], load?: LoadCurve) {
  const current = cutKey(settings);
  const pending = new Map<string, PlanningOptions>();
  for (const item of series) {
    const key = cutKey(item.settings);
    if (key !== current) pending.set(key, item.settings);
  }
  const key = JSON.stringify([...pending.keys()].sort());
  const [curves, setCurves] = useState<Curves>();
  useEffect(() => {
    if (!load || !pending.size) return;
    let cancelled = false;
    const results = new Map<string, PlanningReport>();
    const errors = new Map<string, string>();
    void Promise.all([...pending].map(async ([id, options]) => {
      try {
        results.set(id, await load(options));
      } catch (error) {
        errors.set(id, describeError(error));
      }
    })).then(() => {
      if (!cancelled) setCurves({ key, report, load, results, errors });
    });
    return () => { cancelled = true; };
  }, [key, load, report]);

  const loaded = curves?.key === key && curves.report === report && curves.load === load ? curves : undefined;
  const loading = !!(load && pending.size && !loaded);
  const plotted: PlottedSeries[] = [];
  const errors: string[] = [];
  for (const item of series) {
    const id = cutKey(item.settings);
    const found = id === current ? report : loaded?.results.get(id);
    if (found) plotted.push({ ...item, points: curvePoints(found) });
    else if (!loading) errors.push(`${item.name}. ${loaded?.errors.get(id) ?? 'Usa la referencia de corte actual para calcular la serie.'}`);
  }
  return { plotted, errors, loading };
}
