import { useLayoutEffect, useRef, useState } from 'react';
import { describeError } from './bridge';
import { CalendarOptionsForm, CalendarTable, displayDate } from './calendar-view';
import type { Budget } from './model';
import { exportCalendar, exportProjectSchedule, importProjectSchedule, loadProjectSchedule, previewCalendar,
  type CalendarOptions, type CalendarPreview, type Schedule } from './planning-api';

interface Outcome {
  text?: string;
  schedule?: Schedule | null;
  preview?: CalendarPreview | null;
}

export function ScheduleView({ budget, revision, dirty, recalculationPending }: {
  budget: Budget; revision: number; dirty: boolean; recalculationPending: boolean;
}) {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ text: string; error?: boolean }>();
  const [preview, setPreview] = useState<CalendarPreview>();
  const [view, setView] = useState<'dates' | 'calendar'>('dates');
  const generation = useRef(0);
  const pending = useRef<Promise<void> | undefined>(undefined);
  const context = { budget_id: budget.id, expected_revision: revision };
  const disabled = dirty || working || loading;

  useLayoutEffect(() => {
    const ticket = ++generation.current;
    setLoading(!dirty);
    setSchedule(null);
    setPreview(undefined);
    setResult(undefined);
    async function load() {
      await pending.current;
      if (generation.current !== ticket) return;
      try {
        const loaded = await loadProjectSchedule({ budget_id: budget.id, expected_revision: revision });
        if (generation.current === ticket) setSchedule(loaded);
      } catch (error) {
        if (generation.current === ticket) setResult({ text: describeError(error), error: true });
      } finally {
        if (generation.current === ticket) setLoading(false);
      }
    }
    if (!dirty) void load();
    return () => { generation.current++; };
  }, [budget.id, revision, dirty]);

  function perform(action: () => Promise<Outcome>) {
    if (disabled || pending.current) return;
    const ticket = generation.current;
    setWorking(true);
    setResult(undefined);
    async function run() {
      try {
        const outcome = await action();
        if (generation.current !== ticket) return;
        if (outcome.schedule !== undefined) setSchedule(outcome.schedule);
        if (outcome.preview !== undefined) setPreview(outcome.preview ?? undefined);
        if (outcome.text) setResult({ text: outcome.text });
      } catch (error) {
        if (generation.current === ticket) setResult({ text: describeError(error), error: true });
      }
    }
    pending.current = run().finally(() => {
      pending.current = undefined;
      setWorking(false);
    });
  }

  const nodes = new Map(budget.sub_budgets.flatMap((sub) => sub.nodes).map((node) => [node.id, node]));
  function makePreview(options: CalendarOptions) {
    perform(async () => {
      setPreview(undefined);
      return { preview: await previewCalendar(context, options) };
    });
  }

  return (
    <section className="panel workspace-view planning-page">
      <header className="panel-title"><h2>Programación</h2><span>{budget.name}</span></header>
      <div className="planning-workspace">
        <aside className="planning-tools" aria-label="Herramientas de programación">
          <button disabled={disabled || recalculationPending} onClick={() => perform(async () => {
            await exportProjectSchedule(context);
            return { text: 'Partidas exportadas a Microsoft Project.', schedule: null, preview: null };
          })}>Exportar a Project</button>
          <button disabled={disabled} onClick={() => perform(async () => {
            const imported = await importProjectSchedule(context);
            return { schedule: imported, preview: null, text: `Fechas recuperadas para ${imported.tasks.length} partidas.` };
          })}>Obtener fechas</button>
          <nav aria-label="Vistas de programación">
            <button aria-pressed={view === 'dates'} onClick={() => setView('dates')}>Tiempos y fechas</button>
            <button aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Calendario valorizado</button>
          </nav>
          {recalculationPending && <span role="status">Usa F5 para recalcular los importes.</span>}
          {dirty && <span role="status">Guarda el presupuesto para trabajar con el cronograma.</span>}
          {!dirty && (working || loading) && <span role="status">Procesando…</span>}
          {result && <span className={result.error ? 'error-text' : undefined} role={result.error ? 'alert' : 'status'}>{result.text}</span>}
        </aside>
        {view === 'dates' && <section className="schedule-pane" aria-labelledby="schedule-dates">
          <header className="panel-title"><h3 id="schedule-dates">Tiempos y fechas</h3></header>
          <div className="table-scroll schedule-table" tabIndex={0}>
            <table aria-label="Fechas importadas de Microsoft Project">
              <thead><tr><th>Ítem</th><th>Partida</th><th>Inicio</th><th>Fin</th><th className="numeric">Duración (min)</th>
                <th className="numeric">Días laborables</th></tr></thead>
              <tbody>{schedule?.tasks.map((task) => <tr key={task.node_id}>
                <td className="code">{nodes.get(task.node_id)?.code ?? '—'}</td>
                <td>{nodes.get(task.node_id)?.name ?? task.node_id}</td>
                <td>{displayDate(task.start)}</td><td>{displayDate(task.finish)}</td>
                <td className="numeric">{task.duration_minutes}</td><td className="numeric">{task.days.length}</td>
              </tr>)}</tbody>
            </table>
            {!schedule?.tasks.length && !dirty && !loading && <p className="empty compact">Exporta las partidas y recupera el cronograma desde Project.</p>}
          </div>
        </section>}
        <section className="schedule-pane" aria-labelledby="schedule-calendar" hidden={view !== 'calendar'}>
          <header className="panel-title"><h3 id="schedule-calendar">Calendario valorizado</h3></header>
          <CalendarOptionsForm disabled={disabled || recalculationPending || !schedule?.tasks.length}
            reset={() => setPreview(undefined)} onPreview={makePreview}
            onExport={(options) => perform(async () =>
              (await exportCalendar(context, options, budget.name)) ? { text: 'Calendario exportado a Excel.' } : {},
            )} />
          {preview ? <CalendarTable preview={preview} currency={budget.currency} /> :
            <p className="empty compact">Recupera las fechas de Project para distribuir los importes por periodo.</p>}
        </section>
      </div>
    </section>
  );
}
