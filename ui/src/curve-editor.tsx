import { useState, type FormEvent } from 'react';
import { describeError } from './bridge';
import { builtInPresentations, cutKey, cutLabel, type CurveSeries, type Presentation } from './curve-data';
import { newId } from './model';
import type { PlanningOptions } from './schedule-api';

type Editor = { kind: 'presentation' | 'series'; id?: string; name: string; settings: PlanningOptions };
type Removal = { kind: 'presentation' | 'series'; id: string; name: string };
const months = { min: 1, max: 31, step: 1 } as const;
const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function useCurvePresentations(
  unit: Presentation['unit'], settings: PlanningOptions, entries: Presentation[], save: (items: Presentation[]) => Promise<void>,
) {
  const defaults = builtInPresentations(unit, settings);
  const initial = defaults[0];
  const all = [...defaults.filter(item => !entries.some(saved => saved?.id === item.id)), ...entries];
  const items = all.filter(item => item?.unit === unit && !item.deleted && Array.isArray(item.series))
    .map(item => ({
      ...item,
      settings: { ...initial.settings, ...item.settings },
      series: item.series.filter(item => item?.id && typeof item.name === 'string')
        .map(entry => ({ ...entry, settings: { ...initial.settings, ...entry.settings } })),
    }));
  const [id, setId] = useState(initial.id);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const active = items.find(item => item.id === id) ?? items[0];

  async function persist(next: Presentation[], select?: string) {
    if (pending) return false;
    setPending(true);
    setError('');
    try {
      await save(next);
      if (select) setId(select);
      return true;
    } catch (error) {
      setError(describeError(error));
      return false;
    } finally {
      setPending(false);
    }
  }

  function put(item: Presentation) {
    return persist(all.some(entry => entry?.id === item.id)
      ? all.map(entry => entry?.id === item.id ? item : entry)
      : [...all, item], item.id);
  }

  function move(offset: number) {
    if (!active) return;
    const from = items.findIndex(item => item.id === active.id);
    const neighbor = items[from + offset];
    if (!neighbor) return;
    void persist(all.map(item => item?.id === active.id ? neighbor : item?.id === neighbor.id ? active : item));
  }

  function remove(item: Presentation) {
    const defaultPrefix = `programada-${unit}`;
    return item.id === defaultPrefix || item.id.startsWith(defaultPrefix + '-') ? put({ ...item, deleted: true, series: [] })
      : persist(all.filter(entry => entry?.id !== item.id));
  }

  return { items, active, unit, pending, error, select: setId, put, move, remove };
}

type Controls = ReturnType<typeof useCurvePresentations>;

export function PresentationSelector({ controls }: { controls: Controls }) {
  return <label>Presentación <select aria-label="Presentación" value={controls.active?.id ?? ''} disabled={!controls.items.length || controls.pending}
    onChange={event => controls.select(event.target.value)}>
    {!controls.items.length && <option value="">Sin presentaciones</option>}
    {controls.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
  </select></label>;
}

export function CurveEditor({ controls, settings, canLoad }: {
  controls: Controls; settings: PlanningOptions; canLoad: boolean;
}) {
  const [editor, setEditor] = useState<Editor>();
  const [removal, setRemoval] = useState<Removal>();
  const [invalid, setInvalid] = useState('');
  const { active, pending } = controls;
  const index = controls.items.findIndex(item => item.id === active?.id);
  const disabled = pending || !!editor || !!removal;
  const edit = (value: Editor) => { setInvalid(''); setEditor(value); };

  async function apply(name: string, options: PlanningOptions) {
    if (!editor) return;
    if (editor.kind === 'presentation') {
      const item = editor.id && active?.id === editor.id ? active : undefined;
      const series = item?.series.map((entry, index) => index === 0 && cutKey(entry.settings) === cutKey(item.settings)
        ? { ...entry, settings: options } : entry) ?? [];
      if (await controls.put({ id: item?.id ?? newId(), name, settings: options, unit: controls.unit, series })) setEditor(undefined);
    } else if (active) {
      const item: CurveSeries = { id: editor.id ?? newId(), name, settings: options };
      const series = editor.id ? active.series.map(series => series.id === editor.id ? item : series) : [...active.series, item];
      if (await controls.put({ ...active, series })) setEditor(undefined);
    }
  }

  async function remove() {
    if (!active || !removal) return;
    const saved = removal.kind === 'presentation' ? await controls.remove(active)
      : await controls.put({ ...active, series: active.series.filter(item => item.id !== removal.id) });
    if (saved) setRemoval(undefined);
  }

  return <section className="curve-editor" aria-label="Edición de presentaciones">
    <div className="curve-edit-actions curve-tools">
      <button disabled={disabled} onClick={() => edit({ kind: 'presentation', name: '', settings })}>Nueva presentación</button>
      {active && <>
        <button disabled={disabled} onClick={() => edit({ ...active, kind: 'presentation' })}>Editar presentación</button>
        <button disabled={disabled} onClick={() => setRemoval({ ...active, kind: 'presentation' })}>Eliminar presentación</button>
        <button disabled={disabled || index < 1} onClick={() => controls.move(-1)}>Subir presentación</button>
        <button disabled={disabled || index === controls.items.length - 1} onClick={() => controls.move(1)}>Bajar presentación</button>
        <button className="primary" disabled={disabled} onClick={() => edit({
          kind: 'series', name: '', settings: active.settings,
        })}>Agregar serie programada</button>
      </>}
    </div>
    {!!active?.series.length && <ul className="curve-series-editor">
      {active.series.map(item => <li key={item.id}>
        <span><strong>{item.name}</strong> · {cutLabel(item.settings)}</span>
        <button disabled={disabled} aria-label={`Editar serie ${item.name}`} onClick={() => edit({ ...item, kind: 'series' })}>Editar</button>
        <button disabled={disabled} aria-label={`Quitar serie ${item.name}`} onClick={() => setRemoval({ ...item, kind: 'series' })}>Quitar</button>
      </li>)}
    </ul>}
    {editor && <CutEditor editor={editor} busy={pending} current={settings} canLoad={canLoad}
      apply={(name, options) => void apply(name, options)} error={invalid} setError={setInvalid} cancel={() => setEditor(undefined)} />}
    {removal && <div className="curve-edit-actions" role="group" aria-label="Confirmación de eliminación">
      <span>¿Eliminar {removal.kind === 'series' ? 'la serie' : 'la presentación'} «{removal.name}»?</span>
      <button disabled={pending} onClick={() => setRemoval(undefined)}>Cancelar</button>
      <button className="danger" disabled={pending} onClick={() => void remove()}>Eliminar</button>
    </div>}
    {pending && <p role="status">Guardando presentación…</p>}
    {controls.error && <p className="error-text" role="alert">{controls.error}</p>}
  </section>;
}

function CutEditor({ editor, busy, current, canLoad, apply, error, setError, cancel }: {
  editor: Editor; busy: boolean; current: PlanningOptions; canLoad: boolean;
  apply: (name: string, settings: PlanningOptions) => void; error: string; setError: (value: string) => void; cancel: () => void;
}) {
  const [name, setName] = useState(editor.name);
  const [options, setOptions] = useState(editor.settings);
  const [dates, setDates] = useState(editor.settings.cut_dates.join(', '));
  const change = (next: Partial<PlanningOptions>) => setOptions({ ...options, ...next });
  const { mode } = options;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cut_dates = dates.split(/[\s,;]+/).filter(Boolean);
    const validDate = (date: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
      const parsed = new Date(date + 'T00:00:00Z');
      return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
    };
    if (!name.trim()) return setError('Escribe un nombre.');
    if (!options.ignore_cuts && ((mode === 'custom' && !cut_dates.length)
      || cut_dates.some(date => !validDate(date)) || new Set(cut_dates).size !== cut_dates.length || cut_dates.length >= 1000)) {
      return setError('Escribe fechas de corte distintas en formato AAAA-MM-DD.');
    }
    setError('');
    apply(name.trim(), { ...options, cut_dates });
  }

  return <form className="curve-cut-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>{editor.kind === 'presentation' ? 'Presentación' : 'Serie programada'}</legend>
      <label>Nombre<input value={name} maxLength={120} required onChange={event => setName(event.target.value)} /></label>
      <label>Referencia de corte<select aria-label="Referencia de corte" value={mode} disabled={!canLoad}
        onChange={event => change({ mode: event.target.value as PlanningOptions['mode'],
          ignore_cuts: event.target.value === 'custom' ? false : options.ignore_cuts })}>
        <option value="theory">Períodos teóricos</option><option value="month">Fin de mes</option>
        <option value="fixed">Día fijo mensual</option><option value="twice">Día fijo y fin de mes</option>
        <option value="weekday">Corte semanal</option><option value="custom">Cortes exclusivos</option>
      </select></label>
      {(mode === 'theory' || (mode === 'custom' && options.ignore_cuts)) &&
        <label>Días por período<input type="number" min={1} max={366} step={1} required disabled={!canLoad}
          value={options.period_days || ''} onChange={event => change({ period_days: Number(event.target.value) })} /></label>}
      {mode === 'fixed' && <label>Día fijo<input type="number" {...months} required disabled={!canLoad}
        value={options.fixed_day || ''} onChange={event => change({ fixed_day: Number(event.target.value) })} /></label>}
      {mode === 'twice' && <label>Primer cierre del mes<input type="number" {...months} required disabled={!canLoad}
        value={options.second_day || ''} onChange={event => change({ second_day: Number(event.target.value) })} /></label>}
      {mode === 'weekday' && <label>Día de la semana<select value={options.weekday} disabled={!canLoad}
        onChange={event => change({ weekday: Number(event.target.value) })}>
        {weekdays.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}
      </select></label>}
      <label className="curve-cut-dates">Fechas personalizadas<input value={dates} placeholder="2026-12-31, 2027-01-31"
        disabled={!canLoad || options.ignore_cuts} onChange={event => setDates(event.target.value)} /></label>
      <label className="curve-check"><input type="checkbox" checked={options.ignore_cuts} disabled={!canLoad}
        onChange={event => change({ ignore_cuts: event.target.checked })} /> Desactivar fechas personalizadas</label>
      <div className="curve-edit-actions">
        <button type="button" onClick={() => { setOptions(current); setDates(current.cut_dates.join(', ')); }}>Usar cortes actuales</button>
        <button type="button" onClick={cancel}>Cancelar</button>
        <button type="submit" className="primary">Guardar</button>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
    </fieldset>
  </form>;
}
