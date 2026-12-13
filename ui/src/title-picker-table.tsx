import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { TitleTemplate } from './title-catalog';

const ROW = 28;
const HEADER = 100;
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

interface Props {
  entries: TitleTemplate[];
  selectedId?: string;
  code: string;
  description: string;
  filter: (field: 'code' | 'description', value: string) => void;
  select: (entry?: TitleTemplate) => void;
  accept: (entry: TitleTemplate) => void;
}

export function TitlePickerTable({ entries, selectedId, code, description, filter, select, accept }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ top: 0, height: 450 });
  const index = useMemo(() => entries.map((entry) => ({ entry, name: normalize(entry.name) })), [entries]);
  const rows = useMemo(() => {
    const words = normalize(description).split(/\s+/).filter(Boolean);
    const key = code.trim();
    return index.filter(({ entry, name }) => entry.code.includes(key) && words.every((word) => name.includes(word)))
      .map(({ entry }) => entry);
  }, [index, code, description]);
  const selected = rows.find((entry) => entry.id === selectedId) ?? rows[0];
  const start = Math.min(Math.max(0, rows.length - 1), Math.max(0, Math.floor((viewport.top - HEADER) / ROW) - 6));
  const end = Math.min(rows.length, start + Math.ceil(viewport.height / ROW) + 12);

  useEffect(() => { select(selected); }, [selected, select]);
  useLayoutEffect(() => {
    const element = area.current;
    const index = rows.findIndex((entry) => entry.id === selected?.id);
    if (!element || index < 0) return;
    const top = index * ROW;
    const header = element.querySelector('thead')?.getBoundingClientRect().height ?? HEADER;
    const previous = element.scrollTop;
    if (top < previous) element.scrollTop = top;
    else if (top + header + ROW > previous + element.clientHeight) element.scrollTop = top + header + ROW - element.clientHeight;
    if (element.scrollTop !== previous) setViewport({ top: element.scrollTop, height: element.clientHeight });
  }, [rows, selected]);
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setViewport({ top: element.scrollTop, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function change(field: 'code' | 'description', value: string) {
    if (area.current) area.current.scrollTop = 0;
    setViewport((current) => ({ ...current, top: 0 }));
    filter(field, value);
  }

  function keyboard(event: KeyboardEvent) {
    if (event.key === 'Enter' && selected) { event.preventDefault(); accept(selected); return; }
    const typing = event.target instanceof HTMLInputElement;
    if (!['ArrowUp', 'ArrowDown', ...(typing ? [] : ['Home', 'End'])].includes(event.key)) return;
    event.preventDefault();
    const current = rows.findIndex((entry) => entry.id === selected?.id);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 :
      Math.max(0, Math.min(rows.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)));
    select(rows[next]);
  }

  return <div ref={area} className="table-scroll title-catalog-scroll" tabIndex={0} onKeyDown={keyboard}
    aria-label="Seleccionar título del catálogo" onScroll={(event) => {
      const element = event.currentTarget;
      setViewport({ top: element.scrollTop, height: element.clientHeight });
    }}>
    <table aria-label="Títulos disponibles">
      <colgroup><col className="title-code-column" /><col /></colgroup>
      <thead><tr className="title-catalog-filters">
        <td><label>Código<input type="search" value={code} onChange={(event) => change('code', event.target.value)} /></label></td>
        <td><label>Descripción<input autoFocus type="search" value={description}
          onChange={(event) => change('description', event.target.value)} /></label></td>
      </tr><tr><th scope="col">Código</th><th scope="col">Descripción</th></tr></thead>
      <tbody>
        {start > 0 && <tr className="spacer" aria-hidden="true"><td colSpan={2} style={{ height: start * ROW }} /></tr>}
        {rows.slice(start, end).map((entry) => <tr key={entry.id} aria-current={entry === selected ? 'true' : undefined}
          className={entry === selected ? 'selected' : undefined}
          onPointerDown={(event) => { if (event.button === 0) { select(entry); area.current?.focus({ preventScroll: true }); } }}
          onClick={() => select(entry)} onDoubleClick={() => accept(entry)}>
          <td className="code">{entry.code}</td><td title={entry.name}>{entry.name}</td>
        </tr>)}
        {end < rows.length && <tr className="spacer" aria-hidden="true"><td colSpan={2} style={{ height: (rows.length - end) * ROW }} /></tr>}
      </tbody>
    </table>
    {!rows.length && <p className="empty compact">{entries.length ? 'No hay títulos para estos filtros.' : 'El catálogo está vacío. Crea un título o usa Escribir.'}</p>}
  </div>;
}
