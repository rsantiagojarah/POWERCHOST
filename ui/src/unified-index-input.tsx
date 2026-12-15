import { useId, useState, type KeyboardEvent } from 'react';
import type { ProjectCatalogs, UnifiedIndex } from './model';
import { normalizeUnifiedIndex } from './unified-indices';
import './styles/unified-index-input.css';

interface Props {
  id: string;
  name: string;
  value: string;
  catalogs: ProjectCatalogs;
  disabled: boolean;
  required: boolean;
  onChange: (value: string) => void;
  onLookup: () => void;
}

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

export function UnifiedIndexInput({ id, name, value, catalogs, disabled, required, onChange, onLookup }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const entries = catalogs.unified_indices ?? [];
  const query = searchKey(value);
  const normalized = normalizeUnifiedIndex(value);
  const exact = entries.find(({ code }) => code === normalized);
  const matches = query ? entries.filter((entry) =>
    searchKey(entry.code).includes(query) || searchKey(entry.name).includes(query))
    .sort((a, b) => Number(b.code === normalized) - Number(a.code === normalized)).slice(0, 8) : [];
  const showList = open && Boolean(query);

  function choose(entry: UnifiedIndex) {
    onChange(entry.code);
    setOpen(false);
    setActive(0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && showList) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.target instanceof HTMLInputElement
      && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
      event.preventDefault();
      setOpen(true);
      setActive((current) => event.key === 'ArrowDown' ?
        Math.min(current + 1, matches.length - 1) : Math.max(current - 1, 0));
      return;
    }
    if (event.target instanceof HTMLInputElement && event.key === 'Enter' && showList && matches.length) {
      event.preventDefault();
      choose(matches[Math.min(active, matches.length - 1)]);
    }
  }

  return <div className="unified-index-inline" onKeyDown={onKeyDown} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <div className="unit-field">
      <input id={id} name={name} value={value} disabled={disabled} required={required} maxLength={160}
        role="combobox" aria-autocomplete="list" aria-expanded={showList} aria-controls={listId}
        aria-activedescendant={showList && matches.length ? `${listId}-${Math.min(active, matches.length - 1)}` : undefined}
        autoComplete="off" onFocus={() => setOpen(Boolean(query))}
        onChange={(event) => { onChange(event.target.value); setActive(0); setOpen(true); }} />
      <button type="button" disabled={disabled} onClick={() => { setOpen(false); onLookup(); }}>Buscar índice unificado</button>
    </div>
    {exact && <p className="unified-index-name" role="status">{exact.name}</p>}
    {showList && <div className="unified-index-suggestions" id={listId} role="listbox"
      aria-label="Sugerencias de índices unificados">
      {matches.map((entry, index) => <button type="button" role="option" tabIndex={-1} id={`${listId}-${index}`}
        aria-selected={active === index} className={active === index ? 'selected' : undefined}
        key={entry.code} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(entry)}>
        <span className="code">{entry.code}</span><span>{entry.name}</span>
      </button>)}
      {!matches.length && <p>No hay índices que coincidan.</p>}
    </div>}
  </div>;
}
