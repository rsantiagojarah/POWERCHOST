import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { ProjectCatalogs, Resource, UnifiedIndex } from './model';
import { addUnifiedIndex, editUnifiedIndex, normalizeUnifiedIndex, prepareUnifiedIndexCatalogs,
  removeUnifiedIndex, unifiedIndexUsed } from './unified-indices';
import './styles/unified-index-picker.css';

interface Props {
  catalogs: ProjectCatalogs;
  resources: readonly Resource[];
  value: string;
  persistedValue?: string | null;
  onClose: (selection?: { code: string; catalogs: ProjectCatalogs }) => void;
}

type Action = { kind: 'new' } | { kind: 'edit' | 'delete'; entry: UnifiedIndex };

function key(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

export function UnifiedIndexPicker({ catalogs, resources, value, persistedValue, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [draft, setDraft] = useState(() => prepareUnifiedIndexCatalogs(catalogs));
  const [selectedCode, setSelectedCode] = useState(normalizeUnifiedIndex(value) ?? '');
  const [codeFilter, setCodeFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [action, setAction] = useState<Action>();
  const [error, setError] = useState('');
  const entries = draft.unified_indices ?? [];
  const visible = entries.filter(({ code, name }) =>
    key(code).includes(key(codeFilter)) && key(name).includes(key(nameFilter)));
  const selected = visible.find(({ code }) => code === selectedCode) ?? visible[0];
  const own = selected?.source === 'custom';
  const used = selected && unifiedIndexUsed(resources, selected.code);
  const legacy = value.trim() && !entries.some(({ code }) => code === (normalizeUnifiedIndex(value) ?? value.trim()));
  const canKeepLegacy = legacy && value.trim() === persistedValue?.trim();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function finish(code?: string) {
    dialog.current?.close();
    onClose(code ? { code, catalogs: draft } : undefined);
  }

  function back() { setAction(undefined); setError(''); }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!action) { if (selected) finish(selected.code); return; }
    if (action.kind === 'delete') {
      const result = removeUnifiedIndex(draft, action.entry.code, resources);
      if (typeof result === 'string') { setError(result); return; }
      setDraft(result);
      setSelectedCode('');
      setCodeFilter('');
      setNameFilter('');
      back();
      return;
    }
    const fields = new FormData(event.currentTarget);
    const code = action.kind === 'edit' ? action.entry.code : String(fields.get('code') ?? '').trim();
    const name = String(fields.get('name') ?? '').trim();
    const result = action.kind === 'new' ? addUnifiedIndex(draft, code, name) : editUnifiedIndex(draft, code, name);
    if (typeof result === 'string') { setError(result); return; }
    setDraft(result);
    const savedCode = normalizeUnifiedIndex(code) ?? code;
    setSelectedCode(savedCode);
    setCodeFilter(savedCode);
    setNameFilter('');
    back();
  }

  return <dialog ref={dialog} className="modal unified-index-picker" aria-labelledby={title}
    onCancel={(event) => { event.preventDefault(); event.stopPropagation(); action ? back() : finish(); }}
    onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      action ? back() : finish();
    }}>
    <form onSubmit={submit}>
      <header className="panel-title"><h2 id={title}>Buscador de índices unificados</h2></header>
      <div className="dialog-body">
        {!action ? <>
          <p className="unified-index-source">INEI · R. J. N.° 016-2026 · Base diciembre 2025 = 100</p>
          {legacy && <p role="status" className="catalog-picker-help">El índice {value} no pertenece al catálogo vigente.
            {canKeepLegacy ? ' Puedes conservarlo si no cambias ese campo.' : ' Selecciona un índice del catálogo para guardar el insumo.'}</p>}
          <div className="unified-index-layout">
            <aside className="unified-index-actions" aria-label="Acciones de índices unificados">
              <button type="button" onClick={() => { setError(''); setAction({ kind: 'new' }); }}>Nuevo</button>
              <button type="button" disabled={!own} title={own ? undefined : 'Los índices oficiales no se modifican.'}
                onClick={() => selected && setAction({ kind: 'edit', entry: selected })}>Modificar datos</button>
              <button type="button" disabled={!own || Boolean(used)}
                title={!own ? 'Los índices oficiales no se eliminan.' : used ? 'El índice está usado por un insumo.' : undefined}
                onClick={() => selected && setAction({ kind: 'delete', entry: selected })}>Eliminar</button>
            </aside>
            <div className="unified-index-results">
              <div className="unified-index-filters">
                <label>Código<input type="search" aria-label="Buscar por código" value={codeFilter} autoFocus
                  onChange={(event) => setCodeFilter(event.target.value)} /></label>
                <label>Nombre<input type="search" aria-label="Buscar por nombre" value={nameFilter}
                  onChange={(event) => setNameFilter(event.target.value)} /></label>
              </div>
              <div className="table-scroll">
                <table aria-label="Índices unificados disponibles">
                  <thead><tr><th scope="col">Código</th><th scope="col">Nombre</th></tr></thead>
                  <tbody>{visible.map((entry) => <tr key={entry.code} className={entry === selected ? 'selected' : undefined}
                    onClick={() => setSelectedCode(entry.code)} onDoubleClick={() => finish(entry.code)}>
                    <td className="code"><button type="button" className="text-button" aria-pressed={entry === selected}
                      aria-label={`Seleccionar índice ${entry.code} · ${entry.name}`}>{entry.code}</button></td>
                    <td>{entry.name}{entry.source === 'custom' && <small> · Propio</small>}</td>
                  </tr>)}</tbody>
                </table>
                {!visible.length && <p className="empty compact">No hay índices que coincidan con los filtros.</p>}
              </div>
            </div>
          </div>
        </> : action.kind === 'delete' ?
          <p>¿Eliminar el índice propio <strong>{action.entry.code} · {action.entry.name}</strong>?</p> :
          <div className="form-fields">
            <h3>{action.kind === 'new' ? 'Nuevo índice propio' : 'Modificar índice propio'}</h3>
            <label className="form-control">Código<input name="code" defaultValue={action.kind === 'edit' ? action.entry.code : ''}
              readOnly={action.kind === 'edit'} maxLength={4} autoFocus required /></label>
            <label className="form-control">Nombre<input name="name" defaultValue={action.kind === 'edit' ? action.entry.name : ''}
              maxLength={160} required /></label>
          </div>}
        {error && <p role="alert" className="error-text">{error}</p>}
      </div>
      <footer className="dialog-actions">
        <button type="button" onClick={action ? back : () => finish()}>{action ? 'Volver al catálogo' : 'Cancelar'}</button>
        <button type="submit" className={action?.kind === 'delete' ? 'danger' : 'primary'} disabled={!action && !selected}>
          {action?.kind === 'new' ? 'Guardar índice' : action?.kind === 'edit' ? 'Guardar cambios' :
            action?.kind === 'delete' ? 'Confirmar eliminación' : 'Aceptar'}
        </button>
      </footer>
    </form>
  </dialog>;
}
