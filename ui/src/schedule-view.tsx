import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { describeError } from './bridge';
import { displayDate } from './calendar-view';
import { cutLabel } from './curve-data';
import type { Budget, Project } from './model';
import { acceptDates, exportPlanningGrid, getPlan, getReport, readDates, savePlan, sendPlan,
  type Plan, type CalendarKind, type PlanningOptions, type PlanningReport, type Preferences, type Reading } from './schedule-api';
import { ScheduleGrid, timeReport } from './schedule-grid';
import { ScheduleOutput } from './schedule-output';
import { ProjectReview, Settings } from './schedule-settings';
import './styles/schedule.css';

type Output = { mode: 'print' | 'table' | 'curve'; report: PlanningReport; kind: CalendarKind };
type Prompt = 'settings' | 'export' | 'update' | Reading;
const actions: [string, CalendarKind, string, boolean?][] = [
  ['Curva S', 'value', 'Avance valorizado acumulado', true],
  ['Curva S - HH', 'hh', 'Avance acumulado en horas-hombre', true],
  ['Cal. Valorizado', 'value', 'Calendario valorizado de avance de obra'],
  ['Cal. HH', 'hh', 'Calendario de horas-hombre'],
  ['Cal. Insumos', 'resources', 'Utilización de recursos por importe'],
  ['Cal. Ins. x Cant.', 'quantities', 'Utilización de recursos por cantidad'],
  ['Calend. Mixto', 'mixed', 'Partidas y sus recursos valorizados'],
];

export function ScheduleView({ budget, project, revision, dirty, recalculationPending }: {
  budget: Budget; project: Project; revision: number; dirty: boolean; recalculationPending: boolean;
}) {
  const [plan, setPlan] = useState<Plan>();
  const [output, show] = useState<Output>();
  const [prompt, ask] = useState<Prompt>();
  const [busy, working] = useState(false);
  const [error, fail] = useState('');
  const [notice, notify] = useState('');
  const pending = useRef(false);
  const epoch = useRef(0);
  const ctx = useMemo(() => ({ budget_id: budget.id, expected_revision: revision, expected_version: plan?.version ?? 0 }),
    [budget.id, revision, plan?.version]);
  const times = useMemo(() => plan && timeReport(budget, plan), [budget, plan]);
  const loadCurve = useCallback((s: PlanningOptions) => getReport(ctx, s, output?.kind ?? 'value'), [ctx, output?.kind]);

  useLayoutEffect(() => {
    const id = ++epoch.current;
    setPlan(undefined);
    show(undefined);
    ask(undefined);
    fail('');
    notify('');
    if (!dirty) getPlan({ budget_id: budget.id, expected_revision: revision }).then(data => {
      if (epoch.current === id) setPlan(data);
    }).catch(e => { if (epoch.current === id) fail(describeError(e)); });
    return () => { epoch.current++; };
  }, [budget.id, revision, dirty]);

  const disabled = dirty || !plan || busy;
  const summary = plan?.reading;
  const previous = plan?.stale || plan?.awaiting_dates;
  const span = summary && Math.round((Date.parse(summary.finish) - Date.parse(summary.start)) / 86400000) + 1;
  const problem = plan?.times.find(t => t.problem);
  const blank = !plan?.times.length;
  const lockProject = disabled || recalculationPending || blank || !!problem;
  const state = plan?.stale ? 'Desactualizado · actualiza Project y obtén fechas' :
    plan?.awaiting_dates ? 'Actualizado · vuelve a obtener fechas' :
    !plan?.linked ? summary ? 'Fechas de archivo · sin vínculo' : 'Sin vincular a Project' :
      summary ? 'Fechas de Project' : 'Vinculado · sin fechas';
  function open(value?: Prompt) { fail(''); notify(''); ask(value); }

  async function run(action: () => Promise<{ plan?: Plan; output?: Output; prompt?: Prompt; message?: string }>) {
    if (disabled || pending.current) return;
    const id = epoch.current;
    pending.current = true;
    working(true);
    fail('');
    notify('');
    try {
      const result = await action();
      if (id !== epoch.current) return;
      if (result.plan) setPlan(result.plan);
      ask(result.prompt);
      show(result.output);
      notify(result.message ?? '');
    } catch (e) {
      if (id === epoch.current) fail(describeError(e));
    } finally {
      pending.current = false;
      working(false);
    }
  }

  function configure(changes: Partial<Preferences>, message: string) {
    if (plan) void run(async () => ({ plan: await savePlan(ctx, { ...plan.preferences, ...changes }), message }));
  }

  function send(update: boolean) {
    void run(async () => ({ plan: await sendPlan(ctx, update),
      message: update ? 'Duraciones actualizadas. Obtén las fechas.' : 'Partidas exportadas a Microsoft Project. Obtén las fechas.' }));
  }

  function calendar(kind: CalendarKind, curve = false) {
    if (!plan) return;
    if (previous || !summary || recalculationPending) {
      fail(plan.stale ? 'Actualiza Project y vuelve a obtener fechas.' :
        recalculationPending ? 'Recalcula con F5 antes de generar el calendario.' : 'Debe obtener fechas primero.');
      notify('');
      return;
    }
    void run(async () => ({ output: { mode: curve ? 'curve' : 'table', kind,
      report: await getReport(ctx, plan.preferences.settings, kind) } }));
  }

  const dialog = { close: () => open(), busy, error };
  return <section className="panel workspace-view planning-page timing-page">
    <header className="panel-title"><h2>Programación</h2><span>{project.name} · {budget.name}</span>
      <button disabled={disabled || blank} onClick={() => times && show({ mode: 'print', report: times, kind: 'value' })}>
        Imprimir tiempos programación</button>
      <button disabled={disabled || blank} onClick={() => times && run(async () => ({
        message: await exportPlanningGrid(project, budget, times) ? 'Tiempos guardados en Excel.' : '' }))}>
        Exportar tiempos a Excel</button>
    </header>
    <div className="planning-workspace">
      <aside className="planning-tools" aria-label="Herramientas de programación">
        <button className="primary" disabled={lockProject} onClick={() => plan?.linked || summary ? open('export') : send(false)}>
          Export. a Project</button>
        <button disabled={lockProject || !plan?.linked} onClick={() => open('update')}>Actualizar Project</button>
        <button disabled={lockProject || !plan?.linked || plan.stale}
          onClick={() => run(async () => ({ prompt: await readDates(ctx) }))}>Obtener Fechas</button>
        <button disabled={disabled} onClick={() => open('settings')}>Config. Calend.</button>
        <nav aria-label="Avance y calendarios">
          {actions.map(([text, kind, title, curve]) => <button key={text} disabled={disabled} title={title}
            onClick={() => calendar(kind, curve)}>{text}</button>)}
        </nav>
        <dl className="timing-summary">
          <dt>Inicio</dt><dd>{summary ? displayDate(summary.start) : '—'}</dd>
          <dt>Fin</dt><dd>{summary ? displayDate(summary.finish) : '—'}</dd>
          <dt>Duración</dt><dd>{span ? span + (span === 1 ? ' día' : ' días') : '—'}</dd>
        </dl>
        {previous && summary && <small className="provisional-amount">Última lectura de Project</small>}
      </aside>
      <section className="schedule-pane">
        <header className="panel-title">
          <strong className={plan?.stale ? 'provisional-amount' : ''}>{plan ? state : 'Tiempos y fechas'}</strong>
          {plan && <span>{plan.times.length === 1 ? '1 partida' : plan.times.length + ' partidas'} · {cutLabel(plan.preferences.settings)}</span>}
        </header>
        {dirty ? <p className="empty compact">Guarda el presupuesto para trabajar con el cronograma.</p> :
          !plan ? !error && <p role="status">Cargando tiempos…</p> : blank ?
            <p className="empty compact">Agrega partidas en Subpresupuesto para programarlas.</p> :
            <ScheduleGrid rows={times!.rows} reading={previous ? null : summary} hours={budget.workday_hours} disabled={disabled}
              edit={(id, value) => {
                if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 4294967295) {
                  notify('');
                  fail('Nc debe ser un número entero positivo dentro del rango permitido.');
                  return;
                }
                configure({ crews: { ...plan.preferences.crews, [id]: Number(value) } }, 'Cuadrillas guardadas y duración recalculada.');
              }} />}
        <footer className="timing-status">
          {recalculationPending && <p className="provisional-amount">Usa F5 para recalcular los importes.</p>}
          {problem && <p className="error-text">{times?.rows.find(r => r.id === problem.id)?.cells[1]} · {problem.problem}</p>}
          {error && !prompt && <p className="error-text" role="alert">{error}</p>}
          {(busy || notice) && !prompt && <p role="status">{busy ? 'Procesando…' : notice}</p>}
          <p>Metrado y rendimiento del presupuesto · Tu y Dur calculados · <b>Nc editable</b> (cuadrillas) · Fechas de Project · Dur Project en jornadas de {budget.workday_hours} h</p>
        </footer>
      </section>
    </div>
    {plan && prompt === 'settings' && <Settings {...dialog} settings={plan.preferences.settings}
      save={settings => configure({ settings }, 'Configuración guardada. Se aplicará al abrir cada calendario.')} />}
    {plan && prompt && prompt !== 'settings' && <ProjectReview {...dialog} request={prompt} plan={plan} rows={times!.rows}
      hours={budget.workday_hours} confirm={() => {
        if (typeof prompt === 'string') send(prompt === 'update');
        else void run(async () => ({ plan: await acceptDates(ctx, prompt), message: 'Fechas de Microsoft Project guardadas.' }));
      }} />}
    {plan && output && <ScheduleOutput {...output} budget={budget} project={project} settings={plan.preferences.settings}
      presentations={plan.preferences.presentations} close={() => show(undefined)} loadCurve={loadCurve}
      save={async presentations => {
        const saved = await savePlan(ctx, { ...plan.preferences, presentations });
        setPlan(saved);
      }} />}
  </section>;
}
