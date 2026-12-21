import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { describeError } from './bridge';
import { displayDate } from './calendar-view';
import { CurveChart, CurveTable } from './curve-chart';
import { curveWorkbook, cutLabel, type Presentation } from './curve-data';
import { CurveEditor, PresentationSelector, useCurvePresentations } from './curve-editor';
import { useCurveReport, type LoadCurve } from './curve-report';
import { amount, type Budget, type Project } from './model';
import { exportPlanningGrid, type PlanningOptions, type PlanningReport } from './schedule-api';
import './styles/schedule-output.css';

export type { Presentation } from './curve-data';

interface Props {
  report: PlanningReport;
  project: Project;
  budget: Budget;
  mode: 'table' | 'curve' | 'print';
  settings: PlanningOptions;
  presentations: Presentation[];
  save: (items: Presentation[]) => Promise<void>;
  close: () => void;
  loadCurve?: LoadCurve;
}

export function ScheduleOutput({ report, project, budget, mode, settings, presentations, save, close, loadCurve }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [printPreview, setPrintPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const isCurve = mode === 'curve';
  const print = mode === 'print' || printPreview;
  const unit = report.unit === 'HH' ? 'HH' : 'money';
  const title = isCurve ? unit === 'HH' ? 'Curva S de horas-hombre' : 'Curva S valorizada' : report.title;
  const controls = useCurvePresentations(unit, settings, presentations, save);
  const active = isCurve ? controls.active : undefined;
  const { plotted, loading, errors } = useCurveReport(report, settings, active?.series ?? [], loadCurve);
  const available = isCurve ? plotted.some(item => item.points.length) && !loading && !errors.length : !!report.rows.length;
  const noBase = available && isCurve && plotted.every(item => item.points.every(point => point.start || !point.percent));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function download() {
    if (exporting || !available) return;
    setExporting(true);
    setError('');
    setMessage('');
    try {
      const grid = active ? curveWorkbook({ ...report, title }, active, plotted) : report;
      if (await exportPlanningGrid(project, budget, grid)) setMessage('Archivo Excel guardado.');
    } catch (error) {
      setError(describeError(error));
    } finally {
      setExporting(false);
    }
  }

  function dismiss() {
    if (controls.pending || exporting) return;
    if (printPreview) setPrintPreview(false);
    else close();
  }

  return createPortal(<dialog ref={dialog} className="modal schedule-output" aria-labelledby={titleId}
    data-preview={print} data-curve={isCurve} onCancel={event => { event.preventDefault(); dismiss(); }}>
    <header className="schedule-output-toolbar">
      {isCurve && !print && <PresentationSelector controls={controls} />}
      <div className="schedule-output-actions">
        {!printPreview && <button disabled={exporting || !available} onClick={() => void download()}>
          {exporting ? 'Exportando…' : 'Excel'}
        </button>}
        <button className="primary" disabled={!available} onClick={() => print ? window.print() : setPrintPreview(true)}>
          {print ? 'Imprimir' : 'Vista previa de impresión'}</button>
        <button disabled={controls.pending || exporting} onClick={dismiss}>{printPreview ? 'Volver' : 'Cerrar'}</button>
      </div>
    </header>
    {error && <p className="schedule-output-message error-text" role="alert">{error}</p>}
    {message && <p className="schedule-output-message" role="status">{message}</p>}
    <div className="schedule-output-body">
      <article className="schedule-output-document">
        <header className="schedule-output-heading">
          <h1 id={titleId}>{title}</h1>
          <h2>{project.name}</h2>
          {(project.client || project.location) && <p>{[project.client, project.location].filter(Boolean).join(' · ')}</p>}
          <p>{[budget.name, report.unit, project.settings?.cost_date && `Fecha de costo ${displayDate(project.settings.cost_date)}`]
            .filter(Boolean).join(' · ')}</p>
          {active && <p><strong>{active.name}</strong>{!active.name.endsWith(cutLabel(active.settings)) && ' · ' + cutLabel(active.settings)}</p>}
          {!isCurve && report.periods.length > 0 && <p>{cutLabel(settings)}</p>}
        </header>
        {isCurve ? <>
          {loading && <p role="status">Calculando series programadas…</p>}
          {errors.map((text, index) => <p className="error-text" role="alert" key={index}>{text}</p>)}
          {!active && <p>Crea una presentación para agregar series programadas.</p>}
          {active && !active.series.length && <p>Agrega una serie programada a esta presentación.</p>}
          {!!active?.series.length && !loading && !errors.length && !available && <p>El cronograma no contiene períodos.</p>}
          {noBase && <p>El total programado es cero. La tabla muestra los acumulados disponibles.</p>}
          <CurveChart series={plotted} />
          <CurveTable unit={report.unit} series={plotted} />
        </> : <PlanningTable report={report} bars={settings.format_bars && !print} />}
      </article>
      {isCurve && !print && <CurveEditor key={active?.id} controls={controls} settings={settings} canLoad={!!loadCurve} />}
    </div>
  </dialog>, document.body);
}

function PlanningTable({ report, bars }: { report: PlanningReport; bars: boolean }) {
  if (!report.rows.length) return <p>El informe no contiene filas.</p>;
  const periodIndex = new Map(report.periods.map(period => [period.finish, period]));
  const periodColumns = report.columns.flatMap((column, index) => periodIndex.has(column) ? [index] : []);
  return <div className="table-scroll schedule-output-grid" tabIndex={0} aria-label={`Datos de ${report.title}`}>
    <table aria-label={report.title}>
      <thead><tr>{report.columns.map((column, index) => {
        const period = periodIndex.get(column);
        return <th scope="col" className={index > 2 ? 'numeric' : undefined} key={index}>
          {period ? <>{displayDate(period.start)} – {displayDate(period.finish)}<small>{period.days} días</small></> : column}
        </th>;
      })}</tr></thead>
      <tbody>{report.rows.map((row, index) => {
        const max = bars ? Math.max(0, ...periodColumns.map(col => Number(row.cells[col]) || 0)) : 0;
        return <tr data-kind={row.kind} key={index}>
          {report.columns.map((column, col) => {
            const value = row.cells[col] ?? '';
            const numeric = col > 2 && /^-?\d+(?:\.\d+)?$/.test(value);
            const width = max && periodIndex.has(column) ? Math.max(0, Number(value) / max * 100) : 0;
            const style = col === 1 ? { paddingInlineStart: 9 + row.depth * 15 } : width
              ? { backgroundSize: `${width}% 100%` } : undefined;
            const formatted = numeric ? amount(value, 0) : /^\d{4}-\d{2}-\d{2}$/.test(value) ? displayDate(value) : value;
            return <td key={col} className={numeric ? 'numeric' : col === 0 ? 'code' : undefined}
              data-bar={width > 0} style={style}>{formatted}</td>;
          })}
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
