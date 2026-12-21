import { useEffect, useRef, useState, type ReactNode } from 'react';
import { displayDate } from './calendar-view';
import type { Plan, PlanningOptions, Reading } from './schedule-api';
import { externalDays, type timeReport } from './schedule-grid';

interface Props {
  close: () => void;
  busy: boolean;
  error: string;
}

function Panel({ close, busy, error, title, children, confirm, action }: Props & {
  title: string; children: ReactNode; confirm: () => void; action: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="modal timing-dialog" aria-label={title} ref={ref}
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <header className="panel-title"><h2>{title}</h2></header>
    <form onSubmit={e => { e.preventDefault(); if (!busy) confirm(); }}>
      <div className="dialog-body">{children}
        {error && <p role="alert" className="error-text">{error}</p>}
      </div>
      <footer className="dialog-actions">
        <button type="button" disabled={busy} onClick={close}>Cancelar</button>
        <button className="primary" disabled={busy}>{busy ? 'Procesando…' : action}</button>
      </footer>
    </form>
  </dialog>;
}

export function Settings({ settings, save, ...props }: Props & {
  settings: PlanningOptions; save: (settings: PlanningOptions) => void;
}) {
  const [s, set] = useState(settings);
  const [date, pick] = useState('');
  const [selected, select] = useState('');
  const [warning, warn] = useState('');
  function change(fields: Partial<PlanningOptions>) {
    set({ ...s, ...fields });
    warn('');
  }
  const choice = (mode: PlanningOptions['mode'], label: string) =>
    <label><input type="radio" name="cut" checked={s.mode === mode}
      onChange={() => change(mode === 'custom' ? { mode, ignore_cuts: false } : { mode })} />{label}</label>;
  const number = (key: 'period_days' | 'fixed_day' | 'second_day', label: string) =>
    <input type="number" aria-label={label} min={1} max={key === 'period_days' ? 366 : 31} required
      value={s[key] || ''} onChange={e => change({ [key]: Number(e.target.value) })} />;
  const check = (key: 'ignore_cuts' | 'labor' | 'material' | 'equipment' | 'format_bars', label: string) =>
    <label><input type="checkbox" checked={s[key]} disabled={key === 'ignore_cuts' && s.mode === 'custom'}
      onChange={() => change({ [key]: !s[key] })} />{label}</label>;
  function add() {
    if (!date || date.length !== 10) return warn('Elige una fecha válida.');
    if (s.cut_dates.includes(date)) return warn('Esta fecha ya figura en la lista.');
    change({ cut_dates: [...s.cut_dates, date].sort(), ignore_cuts: false });
    select(date);
    pick('');
  }
  return <Panel {...props} title="Períodos para calendarios" action="Aceptar" confirm={() => save(s)}>
    <div className="timing-settings">
      <fieldset><legend>Calendario teórico</legend>
        <div>{choice('theory', 'Períodos de')}{number('period_days', 'Días por período')} días</div>
      </fieldset>
      <fieldset className="timing-cuts"><legend>Fechas de corte personalizadas</legend>
        {check('ignore_cuts', 'No utilizar')}
        <select size={6} aria-label="Fechas de corte" value={selected} onChange={e => select(e.target.value)}>
          {s.cut_dates.map(c => <option key={c} value={c}>{displayDate(c)}</option>)}
        </select>
        <input aria-label="Nueva fecha de corte" type="date" value={date} onChange={e => pick(e.target.value)} />
        <div><button type="button" onClick={add}>Agregar fecha</button>
          <button type="button" disabled={!selected} onClick={() => {
            change({ cut_dates: s.cut_dates.filter(d => d !== selected) }); select('');
          }}>Quitar fecha</button></div>
        {warning && <span role="alert" className="error-text">{warning}</span>}
      </fieldset>
      <fieldset><legend>Calendarios fechados</legend>
        {choice('month', 'Fin de cada mes')}
        <div>{choice('fixed', 'Día fijo de cada mes')}{number('fixed_day', 'Día fijo')}</div>
        <div>{choice('twice', 'Día')}{number('second_day', 'Día del primer corte')} y fin de cada mes</div>
        <div>{choice('weekday', 'Día de la semana')}
          <select aria-label="Día semanal" value={s.weekday} onChange={e => change({ weekday: Number(e.target.value) })}>
            {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d, i) =>
              <option key={d} value={i + 1}>{d}</option>)}
          </select></div>
        {choice('custom', 'Solo fechas de corte personalizadas')}
      </fieldset>
      <fieldset><legend>Insumos a incluir en el calendario</legend>
        <div>{check('labor', 'Mano de obra')}{check('material', 'Materiales')}{check('equipment', 'Equipo')}</div>
      </fieldset>
      <fieldset><legend>Más opciones</legend>{check('format_bars', 'Usar plantilla de MS Project con barras, columnas y calendario de obra')}</fieldset>
    </div>
  </Panel>;
}

export function ProjectReview({ plan, rows, hours, request, confirm, ...props }: Props & {
  plan: Plan; rows: ReturnType<typeof timeReport>['rows']; hours: string;
  request: Reading | 'update' | 'export'; confirm: () => void;
}) {
  if (typeof request === 'string') {
    const update = request === 'update';
    return <Panel {...props} title={update ? 'Actualizar Project' : 'Exportar a Project'}
      confirm={confirm} action={update ? 'Actualizar' : 'Exportar'}>
      <p>{update ? 'Se enviarán las duraciones de las partidas al proyecto vinculado. Revisa los cambios hechos en Project antes de continuar.'
        : 'Se creará un nuevo cronograma y se reemplazará la vinculación anterior.'}</p>
      <p>Al terminar, tendrás que volver a obtener las fechas.</p>
    </Panel>;
  }
  const previous = new Map(plan.reading?.schedule.tasks.map(t => [t.node_id, t]));
  const incoming = new Map(request.schedule.tasks.map(t => [t.node_id, t]));
  return <Panel {...props} title="Revisar fechas de Microsoft Project" confirm={confirm} action="Aceptar fechas">
    <p>{displayDate(request.start)} — {displayDate(request.finish)} · {incoming.size} partidas.
      Las diferencias se resaltan. La duración calculada en POWERCHOST se conserva.</p>
    <div className="table-scroll"><table><thead><tr>
      {['Partida', 'Fechas anteriores', 'Inicio', 'Fin', 'Dur', 'Project anterior', 'Dur Project'].map(t => <th key={t}>{t}</th>)}
    </tr></thead><tbody>{rows.map(({ id, cells, kind }) => {
      const t = incoming.get(id);
      if (kind !== 'item' || !t) return null;
      const old = previous.get(id);
      const d = externalDays(t, hours);
      const differs = cells[7] !== d || old && (old.start !== t.start || old.finish !== t.finish || old.duration_minutes !== t.duration_minutes);
      return <tr key={id} className={differs ? 'provisional-amount' : ''}>
        <td title={cells[1]}>{cells[0]} · {cells[1]}</td>
        <td>{old ? displayDate(old.start) + ' – ' + displayDate(old.finish) : '—'}</td>
        <td>{displayDate(t.start)}</td><td>{displayDate(t.finish)}</td><td>{cells[7]}</td>
        <td>{old ? externalDays(old, hours) : '—'}</td><td>{d}</td></tr>;
    })}</tbody></table></div>
  </Panel>;
}
