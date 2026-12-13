import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { InlineDecimal } from './inline-decimal';
import { amount, type BudgetIssue, type BudgetNode, type Id, type NodeTotals } from './model';
import { visibleTree } from './structure';

const ROW_HEIGHT = 27;
const ROW_STYLE = { '--budget-row-height': `${ROW_HEIGHT}px` } as CSSProperties;
const BUFFER = 8;
const interactive = (target: EventTarget) => target instanceof Element &&
  Boolean(target.closest('button, input, select, textarea, a, [contenteditable]'));

interface GridProps {
  nodes: BudgetNode[];
  totals?: NodeTotals[];
  issues?: BudgetIssue[];
  selected?: Id;
  reveal?: Id;
  revealVersion?: number;
  changeLevel?: (inward: boolean) => boolean;
  changeOrder?: (direction: number) => boolean;
  currency: string;
  select: (id: Id) => void;
  edit: (node: BudgetNode) => void;
  editQuantity?: (id: Id, value: string) => void;
  inspectMeasures: (node: BudgetNode) => void;
  inspectAnalysis: (node: BudgetNode) => void;
  copy: () => void;
  paste: () => void;
}

function InspectCell({ label, shown, open }: { label: string; shown: string; open: () => void }) {
  return <button type="button" className="inspect-cell" aria-label={label} title={`${label} · Doble clic o Enter`}
    onClick={(event) => {
      if (event.detail === 0) { event.stopPropagation(); open(); }
    }}
    onDoubleClick={(event) => { event.stopPropagation(); open(); }}>{shown}</button>;
}

function scrollToRow(area: HTMLDivElement, index: number) {
  const top = index * ROW_HEIGHT;
  const bottom = top + 2 * ROW_HEIGHT;
  if (top < area.scrollTop) area.scrollTop = top;
  else if (bottom > area.scrollTop + area.clientHeight) area.scrollTop = bottom - area.clientHeight;
}

export function BudgetGrid({
  nodes, totals, issues, selected, reveal, revealVersion, changeLevel, changeOrder, currency, select, edit, editQuantity, inspectMeasures, inspectAnalysis, copy, paste,
}: GridProps) {
  const scrollArea = useRef<HTMLDivElement>(null);
  const revealed = useRef<Id>(undefined);
  const [collapsed, setCollapsed] = useState<ReadonlySet<Id>>(new Set());
  const [viewport, setViewport] = useState({ top: 0, height: 450 });
  const rows = useMemo(() => visibleTree(nodes, collapsed), [nodes, collapsed]);
  const calculated = useMemo(() => new Map(totals?.map((item) => [item.id, item])), [totals]);
  const pending = useMemo(() => new Set(issues?.filter((issue) => issue.kind !== 'quantity')
    .map((issue) => issue.analysis_id)), [issues]);
  const start = Math.min(Math.max(0, rows.length - 1), Math.max(0, Math.floor(viewport.top / ROW_HEIGHT) - BUFFER));
  const end = Math.min(rows.length, start + Math.ceil(viewport.height / ROW_HEIGHT) + BUFFER * 2);

  useEffect(() => {
    const area = scrollArea.current;
    if (!area) return;
    const observer = new ResizeObserver(() => setViewport({ top: area.scrollTop, height: area.clientHeight }));
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const area = scrollArea.current;
    const key = `${reveal}:${revealVersion ?? 0}`;
    if (!area || !reveal || reveal !== selected || key === revealed.current) return;
    const index = rows.findIndex((row) => row.node.id === reveal);
    if (index >= 0) {
      revealed.current = key;
      scrollToRow(area, index);
      return;
    }
    const parents = new Map(nodes.map((node) => [node.id, node.parent_id]));
    const next = new Set(collapsed);
    const seen = new Set<Id>();
    for (let id = parents.get(reveal); id && !seen.has(id); id = parents.get(id)) {
      seen.add(id);
      next.delete(id);
    }
    if (next.size !== collapsed.size) setCollapsed(next);
  }, [collapsed, nodes, reveal, revealVersion, rows, selected]);

  function toggle(id: Id) {
    setCollapsed((previous) => {
      const updated = new Set(previous);
      if (updated.has(id)) updated.delete(id);
      else updated.add(id);
      return updated;
    });
  }

  function selectRow(id: Id, target: EventTarget) {
    if (id !== selected) select(id);
    if (!interactive(target)) scrollArea.current?.focus({ preventScroll: true });
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      if (changeOrder) { event.preventDefault(); changeOrder(event.key === 'ArrowUp' ? -1 : 1); }
      return;
    }
    if (event.altKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      if (changeLevel) { event.preventDefault(); changeLevel(event.key === 'ArrowRight'); }
      return;
    }
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey && changeLevel) {
      if (changeLevel(!event.shiftKey)) event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && ['c', 'v'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      if (event.key.toLowerCase() === 'c') copy();
      else paste();
      return;
    }
    const index = rows.findIndex((row) => row.node.id === selected);
    const row = rows[index];
    if ((event.key === 'Enter' || event.key === 'F2') && row) {
      event.preventDefault();
      edit(row.node);
      return;
    }
    if (['ArrowLeft', 'ArrowRight'].includes(event.key) && row?.hasChildren) {
      const shouldCollapse = event.key === 'ArrowLeft';
      if (shouldCollapse !== collapsed.has(row.node.id)) toggle(row.node.id);
      event.preventDefault();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || !rows.length) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(rows.length - 1, index + step));
    if (rows[next].node.id !== selected) select(rows[next].node.id);
    const area = scrollArea.current;
    if (area) scrollToRow(area, next);
  }

  return (
    <div className="table-scroll budget-scroll" ref={scrollArea} tabIndex={0}
      aria-label="Presupuesto, usa las flechas para seleccionar partidas" onKeyDown={keyboard}
      onScroll={(event) => setViewport({ top: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}>
      <table className="budget-grid" aria-label="Partidas del presupuesto" aria-rowcount={rows.length + 1} style={ROW_STYLE}>
        <colgroup><col className="item-code" /><col /><col className="item-unit" /><col className="item-amount" /><col className="item-money" /><col className="item-money" /></colgroup>
        <thead><tr><th>Ítem</th><th>Descripción</th><th>Und.</th><th className="numeric">Metrado</th>
          <th className="numeric" aria-label={`Precio unitario (${currency})`} title={`Precio unitario (${currency})`}>
            P. unitario
          </th><th className="numeric">Parcial ({currency})</th></tr></thead>
        <tbody>
          {start > 0 && <tr aria-hidden="true" className="spacer"><td colSpan={6} style={{ height: start * ROW_HEIGHT }} /></tr>}
          {rows.slice(start, end).map(({ node, depth, hasChildren }, index) => {
            const total = calculated.get(node.id);
            const active = selected === node.id;
            const item = node.kind === 'item';
            const derived = node.measurements.length > 0;
            const pendingQuantity = item && !derived && node.quantity === '';
            const incomplete = Boolean(node.analysis_id && pending.has(node.analysis_id));
            return (
              <tr key={node.id} className={`${item ? 'item-row' : 'title-row'}${active ? ' selected' : ''}`}
                aria-rowindex={start + index + 2} aria-current={active ? 'true' : undefined}
                onPointerDown={(event) => {
                  const disclosure = event.target instanceof Element && event.target.closest('.disclosure');
                  if (event.pointerType === 'mouse' && event.button === 0 && !disclosure) selectRow(node.id, event.target);
                }} onClick={(event) => selectRow(node.id, event.target)} onDoubleClick={() => edit(node)}>
                <td className="code" title={node.code}>{node.code}</td>
                <td><div className="tree-label" style={{ paddingLeft: Math.min(depth, 12) * 18 }}>
                  {hasChildren ? <button className="disclosure" aria-expanded={!collapsed.has(node.id)}
                    aria-label={collapsed.has(node.id) ? `Expandir ${node.name}` : `Contraer ${node.name}`}
                    onClick={(event) => { event.stopPropagation(); toggle(node.id); }}>
                    {collapsed.has(node.id) ? '▸' : '▾'}</button> : <span className="tree-spacer" aria-hidden="true" />}
                  <span title={node.name}>{node.name}</span>
                </div></td>
                <td>{node.unit}</td>
                <td className={`numeric${pendingQuantity ? ' provisional-amount' : ''}`}>{item && (derived ? (
                  <InspectCell label={`Planilla de metrados de ${node.name}`} shown={amount(total?.quantity, 0)}
                    open={() => inspectMeasures(node)} />
                ) : (
                  <InlineDecimal value={node.quantity} label={`Metrado de ${node.name}`} allowEmpty
                    onCommit={editQuantity && ((value) => editQuantity(node.id, value))} format={(value) => amount(value, 0)} />
                ))}</td>
                <td className={`numeric${incomplete ? ' provisional-amount' : ''}`}>{item && (
                  <InspectCell label={`Precio unitario de ${node.name}${incomplete ? ' · provisional' : ''}`}
                    shown={amount(total?.unit_price)} open={() => inspectAnalysis(node)} />
                )}</td>
                <td className={`numeric${incomplete || pendingQuantity ? ' provisional-amount' : ''}`}>
                  {pendingQuantity ? '???' : amount(total?.partial)}
                </td>
              </tr>
            );
          })}
          {end < rows.length && <tr aria-hidden="true" className="spacer"><td colSpan={6} style={{ height: (rows.length - end) * ROW_HEIGHT }} /></tr>}
        </tbody>
      </table>
      {!rows.length && <p className="empty">Agrega un título o una partida para armar el presupuesto.</p>}
    </div>
  );
}
