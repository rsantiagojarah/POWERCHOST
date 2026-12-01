import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { newId, type Client, type ProjectCatalogs, type ProjectLocation } from './model';
import './styles/project-catalog-picker.css';

interface ProjectCatalogPickerProps {
  kind: 'client' | 'location';
  catalogs: ProjectCatalogs;
  selectedId?: string | null;
  protectedIds: ReadonlySet<string>;
  accept: (selectedId: string | null, catalogs: ProjectCatalogs) => void;
  close: () => void;
}

type Entry = Client | ProjectLocation;
type Action = { kind: 'edit'; entry?: Entry } | { kind: 'remove'; entry: Entry };
type Row = { id: string | null; code: string; values: string[]; label: string; search: string[] };

function searchKey(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

function nextCode(entries: readonly Entry[], prefix = ''): string {
  const used = new Set(entries.map(({ code }) => code));
  for (let number = 1; ; number++) {
    const code = prefix + String(number).padStart(4, '0');
    if (!used.has(code)) return code;
  }
}

function makeRow(id: string | null, code: string, values: string[], label = values.join(', ')): Row {
  return { id, code, values, label, search: [code, ...values].map(searchKey) };
}

function rowFor(entry: Entry): Row {
  const { id, code } = entry;
  const values = 'name' in entry ? [entry.name] : [entry.district, entry.province, entry.department];
  return makeRow(id, code, values);
}

const noClient = makeRow(null, '—', ['Sin cliente']);
const noLocation = makeRow(null, '0000', ['Sin distrito', 'Sin provincia', 'Sin departamento'], 'Sin ubicación');

export function ProjectCatalogPicker({ kind, catalogs, selectedId, protectedIds, accept, close }: ProjectCatalogPickerProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const focusAfterAction = useRef(false);
  const [draft, setDraft] = useState(catalogs);
  const [selection, setSelection] = useState<string | null>(selectedId ?? null);
  const [filters, setFilters] = useState<string[]>([]);
  const [advanced, setAdvanced] = useState(true);
  const [action, setAction] = useState<Action>();
  const [error, setError] = useState('');
  const client = kind === 'client';
  const title = client ? 'Clientes registrados' : 'Buscador de ubicaciones';
  const headers = client ? ['Código', 'Nombre'] : ['Código', 'Distrito', 'Provincia', 'Departamento'];
  const entries = client ? draft.clients : draft.locations;
  const rows = useMemo(() => [client ? noClient : noLocation, ...entries.map(rowFor)], [client, entries]);
  const queries = headers.map((_, index) => {
    const key = searchKey(filters[index] ?? '');
    return client && advanced && index === 1 ? key.split(/\s+/u) : [key];
  });
  const visible = rows.filter(({ search }) => queries.every((terms, index) =>
    terms.every((term) => search[index].includes(term))));
  const selected = visible.find(({ id }) => id === selection) ?? visible[0];
  const selectedEntry = entries.find(({ id }) => id === selected?.id);
  const isProtected = !!selectedEntry && protectedIds.has(selectedEntry.id);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  useEffect(() => {
    if (action || !focusAfterAction.current) return;
    focusAfterAction.current = false;
    table.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
  }, [action]);

  function finish(row?: Row) {
    dialog.current?.close();
    if (row) accept(row.id, draft);
    else close();
  }

  function backToList() {
    focusAfterAction.current = true;
    setAction(undefined);
    setError('');
  }

  function updateFilter(index: number, value: string) {
    setFilters((previous) => {
      const next = [...previous];
      next[index] = value;
      return next;
    });
  }

  function escape() {
    if (action) backToList();
    else finish();
  }

  function moveSelection(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets: Record<string, number> = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: visible.length - 1 };
    const next = offsets[event.key];
    if (next === undefined || !visible[next]) return;
    event.preventDefault();
    setSelection(visible[next].id);
    table.current?.querySelectorAll<HTMLButtonElement>('tbody button')[next]?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!action) {
      if (selected) finish(selected);
      return;
    }
    if (action.kind === 'remove') {
      const { id } = action.entry;
      if (protectedIds.has(id)) { setError('Esta ficha está asociada a una obra.'); return; }
      const next = client ? { ...draft, clients: draft.clients.filter((entry) => entry.id !== id) } :
        { ...draft, locations: draft.locations.filter((entry) => entry.id !== id) };
      setDraft(next);
      setSelection(null);
      backToList();
      return;
    }

    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const id = action.entry?.id ?? newId();
    const code = action.entry?.code ?? nextCode(entries, client ? '' : 'LOC-');
    if (client) {
      const name = text('name');
      if (!name) { setError('Completa el nombre del cliente.'); return; }
      const entry = { id, code, name };
      setDraft({ ...draft, clients: action.entry ? draft.clients.map((item) => item.id === id ? entry : item) : [...draft.clients, entry] });
    } else {
      const district = text('district'), province = text('province'), department = text('department');
      if (!district || !province || !department) { setError('Completa el distrito, la provincia y el departamento.'); return; }
      const entry = { id, code, district, province, department };
      setDraft({ ...draft, locations: action.entry ? draft.locations.map((item) => item.id === id ? entry : item) : [...draft.locations, entry] });
    }
    setFilters([]);
    setSelection(id);
    backToList();
  }

  const editing = action?.kind === 'edit' ? action.entry : undefined;
  return (
    <dialog ref={dialog} className={`modal project-catalog-picker ${client ? 'client-catalog' : 'location-catalog'}`} aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); escape(); }
        if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
          event.preventDefault(); event.stopPropagation();
        }
      }}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); escape(); }}>
      <form onSubmit={submit}>
        <header className="panel-title"><h2 id={titleId}>{title}</h2></header>
        <div className="dialog-body">
          {!action && <>
            <div className="catalog-picker-tools">
              <button className="primary" type="button" onClick={() => setAction({ kind: 'edit' })}>{client ? 'Nuevo cliente' : 'Nueva ubicación'}</button>
              <button type="button" disabled={!selectedEntry} onClick={() => selectedEntry && setAction({ kind: 'edit', entry: selectedEntry })}>Editar datos</button>
              <button type="button" disabled={!selectedEntry || isProtected} onClick={() => selectedEntry && setAction({ kind: 'remove', entry: selectedEntry })}
                aria-describedby={isProtected ? `${titleId}-protected` : undefined}>Eliminar</button>
              {client && <label className="catalog-picker-advanced"><input type="checkbox" checked={advanced}
                onChange={(event) => setAdvanced(event.target.checked)} />Utilizar búsqueda avanzada</label>}
            </div>
            {isProtected && <p id={`${titleId}-protected`} className="catalog-picker-help">La ficha está asociada a una obra y su eliminación está deshabilitada.</p>}
            <div className="catalog-picker-filters">
              {headers.map((header, index) => <label key={header}>{header}
                <input type="search" aria-label={`Buscar por ${header.toLocaleLowerCase('es')}`} value={filters[index] ?? ''} autoFocus={index === 0}
                  onChange={(event) => updateFilter(index, event.target.value)} />
              </label>)}
            </div>
            <div className="table-scroll catalog-picker-rows">
              <table ref={table} aria-label={title}>
                <thead><tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
                <tbody>{visible.map((row, index) => <tr key={row.id === null ? 'unassigned' : `entry-${row.id}`} className={row === selected ? 'selected' : undefined}
                  onClick={() => setSelection(row.id)} onDoubleClick={() => finish(row)}>
                  <td className="code"><button className="text-button" type="button" aria-label={`Seleccionar ${row.label} · ${row.code}`}
                    tabIndex={row === selected ? 0 : -1} aria-pressed={row === selected} onKeyDown={(event) => moveSelection(event, index)}>{row.code}</button></td>
                  {row.values.map((value, column) => <td key={headers[column + 1]}>{value}</td>)}
                </tr>)}</tbody>
              </table>
              {visible.length === 0 && <p className="empty compact">No hay resultados para esos filtros.</p>}
            </div>
          </>}
          {action?.kind === 'edit' && <div className="form-fields">
            <h2>{action.entry ? 'Editar datos' : client ? 'Nuevo cliente' : 'Nueva ubicación'}</h2>
            <label className="form-control">Código<input value={editing?.code ?? '(Auto)'} readOnly /></label>
            {client ? <label className="form-control">Nombre<input name="name" defaultValue={editing && 'name' in editing ? editing.name : ''} maxLength={160} autoFocus required /></label> : <>
              <label className="form-control">Distrito<input name="district" defaultValue={editing && 'district' in editing ? editing.district : ''} maxLength={100} autoFocus required /></label>
              <label className="form-control">Provincia<input name="province" defaultValue={editing && 'province' in editing ? editing.province : ''} maxLength={100} required /></label>
              <label className="form-control">Departamento<input name="department" defaultValue={editing && 'department' in editing ? editing.department : ''} maxLength={100} required /></label>
            </>}
          </div>}
          {action?.kind === 'remove' && <p>Quitar del catálogo <strong>{rowFor(action.entry).label}</strong>.</p>}
          {error && <p className="error-text" role="alert">{error}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" onClick={action ? backToList : () => finish()}>{action ? 'Volver al catálogo' : 'Cancelar'}</button>
          <button type="submit" className={action?.kind === 'remove' ? 'danger' : 'primary'} disabled={!action && !selected}>
            {action?.kind === 'edit' ? 'Guardar ficha' : action?.kind === 'remove' ? 'Confirmar eliminación' : 'Aceptar'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
