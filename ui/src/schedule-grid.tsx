import { useState, useMemo, useLayoutEffect, useRef } from 'react';
import { amount, type Budget, type BudgetNode } from './model';
import { displayDate } from './calendar-view';
import type { Plan, PlanningReport, Reading } from './schedule-api';
import type { ScheduleTask } from './planning-api';

type Row = PlanningReport['rows'][number] & { id: string; problem?: string | null };

export function timeReport(budget: Budget, plan: Plan): Omit<PlanningReport, 'rows'> & { rows: Row[] } {
  const times = new Map(plan.times.map(t => [t.id, t]));
  const rows: Row[] = [];
  for (const sub of budget.sub_budgets) {
    rows.push({ id: sub.id, kind: 'sub', depth: 0, cells: ['', sub.name, '', '', '', '', '', ''] });
    const children = new Map<string, BudgetNode[]>();
    for (const node of sub.nodes) {
      const key = node.parent_id ?? '';
      if (!children.has(key)) children.set(key, []);
      children.get(key)!.push(node);
    }
    function append(parent: string, depth: number) {
      for (const n of children.get(parent) ?? []) {
        const t = times.get(n.id);
        const values = t ? [t.quantity, t.productivity, t.tu, String(plan.preferences.crews[n.id] ?? 1),
          t.duration?.toString() ?? 'Pendiente'] : ['', '', '', '', ''];
        rows.push({ id: n.id, kind: n.kind, depth, cells: [n.code, n.name, n.unit, ...values], problem: t?.problem });
        if (n.kind === 'title') append(n.id, depth + 1);
      }
    }
    append('', 1);
  }
  return { title: 'Tiempos para programación', unit: 'Días laborables', periods: [], cumulative: [], percent: [],
    columns: ['Ítem', 'Descripción', 'Unidad', 'Metrado', 'Rend.', 'Tu', 'Nc', 'Tiempo'], rows };
}

export function externalDays(t: ScheduleTask, hours: string) {
  const minutes = Number(hours) * 60;
  return minutes > 0 ? String(Number((t.duration_minutes / minutes).toFixed(4))) : '—';
}

export function ScheduleGrid({ rows, reading, hours, disabled, edit }: {
  rows: Row[]; reading?: Reading | null; hours: string; disabled: boolean; edit: (id: string, value: string) => void;
}) {
  const [selected, select] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, resize] = useState(900);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect.height));
    observer.observe(scroll.current!);
    return () => observer.disconnect();
  }, []);
  const index = Math.max(0, Math.floor(top / 28) - 12);
  const end = Math.min(rows.length, index + Math.ceil(height / 28) + 30);
  const tasks = useMemo(() => new Map(reading?.schedule.tasks.map(t => [t.node_id, t])), [reading]);
  function space(count: number) {
    return count > 0 && <tr aria-hidden="true" className="spacer"><td colSpan={11} style={{ height: count * 28 }} /></tr>;
  }
  return <div className="table-scroll schedule-table" tabIndex={0} ref={scroll} onScroll={e => setTop(e.currentTarget.scrollTop)}>
    <table className="budget-grid timing-grid" aria-label="Tiempos y fechas de las partidas" aria-rowcount={rows.length + 1}>
      <colgroup>{[103, 0, 51, 97, 91, 83, 63, 59, 92, 92, 90].map((width, i) =>
        <col key={i} style={{ width: width || undefined }} />)}</colgroup>
      <thead><tr>{['Ítem', 'Partida', 'Und', 'Metrado', 'Rend.', 'Tu', 'Nc', 'Dur', 'Inicio', 'Fin', 'Dur Project'].map((v, i) =>
        <th className={i >= 3 ? 'numeric' : ''} key={v}>{v}</th>)}</tr></thead>
      <tbody>{space(index)}{rows.slice(index, end).map(({ id, kind, cells, depth, problem }, pos) => {
        const [code, name, unit, quantity, productivity, tu, nc, days] = cells;
        const task = tasks.get(id);
        const key = kind + id;
        const info = problem ? name + ' · ' + problem : name;
        return <tr key={key} aria-rowindex={index + pos + 2} aria-selected={selected === key}
          className={[kind === 'item' ? '' : 'title-row', kind, selected === key ? 'selected' : ''].join(' ')}
          onClick={() => select(key)}>
          <td className="code" title={code}>{code}</td>
          <td colSpan={kind === 'item' ? 1 : 10} style={{ paddingLeft: 8 + depth * 14 }} title={info}>{name}</td>
          {kind === 'item' && <>
            <td title={unit}>{unit}</td>
            {[quantity, productivity, tu].map((s, i) => <td className="numeric" key={i} title={s}>{s ? amount(s, 0) : '—'}</td>)}
            <td><input aria-label={'Nc ' + code} key={nc} className="numeric" inputMode="numeric" defaultValue={nc}
              disabled={disabled} onFocus={e => { select(key); e.currentTarget.select(); }}
              onKeyDown={e => {
                if (e.key === 'Escape') e.currentTarget.value = nc;
                if (['Escape', 'Enter'].includes(e.key)) { e.preventDefault(); e.currentTarget.blur(); }
              }}
              onBlur={e => {
                const value = e.currentTarget.value.trim();
                e.currentTarget.value = nc;
                if (nc !== value) edit(id, value);
              }} /></td>
            <td className={problem ? 'error-text' : 'numeric'} title={problem ?? days}>{problem ? 'Revisar' : days}</td>
            <td className="numeric">{task ? displayDate(task.start) : '—'}</td>
            <td className="numeric">{task ? displayDate(task.finish) : '—'}</td>
            <td className="numeric" title={task && (task.duration_minutes + ' min · ' + task.days.length + ' días con trabajo')}>
              {task ? externalDays(task, hours) : '—'}</td>
          </>}
        </tr>;
      })}{space(rows.length - end)}</tbody>
    </table>
  </div>;
}
