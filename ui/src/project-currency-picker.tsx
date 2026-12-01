import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ProjectCurrency } from './model';
import './styles/project-catalog-picker.css';

interface ProjectCurrencyPickerProps {
  currencies: ProjectCurrency[];
  selectedCode: string;
  protectedCodes: ReadonlySet<string>;
  accept: (selectedCode: string, currencies: ProjectCurrency[]) => void;
  close: () => void;
}

type Action = { kind: 'edit'; currency?: ProjectCurrency } | { kind: 'remove'; currency: ProjectCurrency };

function currencyKey(value: string): string {
  return value.trim().toLocaleLowerCase('es');
}

export function ProjectCurrencyPicker({ currencies, selectedCode, protectedCodes, accept, close }: ProjectCurrencyPickerProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const focusAfterAction = useRef(false);
  const [draft, setDraft] = useState(currencies);
  const [selection, setSelection] = useState(selectedCode);
  const [symbolFilter, setSymbolFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [action, setAction] = useState<Action>();
  const [error, setError] = useState('');
  const visible = draft.filter(({ symbol, name }) => currencyKey(symbol).includes(currencyKey(symbolFilter)) &&
    currencyKey(name).includes(currencyKey(nameFilter)));
  const selected = visible.find(({ code }) => code === selection) ?? visible[0];
  const editing = action?.kind === 'edit' ? action.currency : undefined;
  const symbolLocked = !!editing && protectedCodes.has(editing.code);
  const deletionLocked = !!selected && protectedCodes.has(selected.code);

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

  function finish(currency?: ProjectCurrency) {
    dialog.current?.close();
    if (currency) accept(currency.code, draft);
    else close();
  }

  function backToList() {
    focusAfterAction.current = true;
    setAction(undefined);
    setError('');
  }

  function escape() {
    if (action) backToList();
    else finish();
  }

  function moveSelection(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const positions: Record<string, number> = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: visible.length - 1 };
    const next = positions[event.key];
    if (next === undefined || !visible[next]) return;
    event.preventDefault();
    setSelection(visible[next].code);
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
      const { code } = action.currency;
      if (protectedCodes.has(code)) { setError('Esta moneda está en uso.'); return; }
      setDraft(draft.filter((currency) => currency.code !== code));
      setSelection('');
      backToList();
      return;
    }

    const data = new FormData(event.currentTarget);
    const original = action.currency;
    const symbol = original && symbolLocked ? original.symbol : String(data.get('symbol') ?? '').trim();
    const name = String(data.get('name') ?? '').trim();
    if (!symbol || !name) { setError('Completa el símbolo y la descripción.'); return; }

    const keepCode = original && (symbolLocked || symbol === original.symbol || ['PEN', 'USD'].includes(original.code));
    const code = keepCode ? original.code : symbol;
    const keys = new Set([currencyKey(code), currencyKey(symbol)]);
    if (draft.some((currency) => currency.code !== original?.code &&
      (keys.has(currencyKey(currency.code)) || keys.has(currencyKey(currency.symbol))))) {
      setError('El símbolo ya está registrado.');
      return;
    }

    const entry = { code, symbol, name };
    setDraft(original ? draft.map((currency) => currency.code === original.code ? entry : currency) : [...draft, entry]);
    setSelection(code);
    setSymbolFilter('');
    setNameFilter('');
    backToList();
  }

  return (
    <dialog ref={dialog} className="modal project-catalog-picker client-catalog" aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); escape(); }
        if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
          event.preventDefault(); event.stopPropagation();
        }
      }}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); escape(); }}>
      <form onSubmit={submit}>
        <header className="panel-title"><h2 id={titleId}>Editar moneda</h2></header>
        <div className="dialog-body">
          {!action && <>
            <div className="catalog-picker-tools">
              <button className="primary" type="button" onClick={() => setAction({ kind: 'edit' })}>Nuevo</button>
              <button type="button" disabled={!selected} onClick={() => selected && setAction({ kind: 'edit', currency: selected })}>Modificar datos</button>
              <button type="button" disabled={!selected || deletionLocked} aria-describedby={deletionLocked ? `${titleId}-protected` : undefined}
                onClick={() => selected && setAction({ kind: 'remove', currency: selected })}>Eliminar</button>
            </div>
            {deletionLocked && <p id={`${titleId}-protected`} className="catalog-picker-help">La moneda está en uso y no se puede eliminar.</p>}
            <div className="catalog-picker-filters">
              <label>Símbolo<input type="search" aria-label="Buscar por símbolo" value={symbolFilter} autoFocus
                onChange={(event) => setSymbolFilter(event.target.value)} /></label>
              <label>Descripción<input type="search" aria-label="Buscar por descripción" value={nameFilter}
                onChange={(event) => setNameFilter(event.target.value)} /></label>
            </div>
            <div className="table-scroll catalog-picker-rows">
              <table ref={table} aria-label="Monedas registradas">
                <thead><tr><th scope="col">Símbolo</th><th scope="col">Descripción</th></tr></thead>
                <tbody>{visible.map((currency, index) => <tr key={currency.code} className={currency === selected ? 'selected' : undefined}
                  onClick={() => setSelection(currency.code)} onDoubleClick={() => finish(currency)}>
                  <td className="code"><button className="text-button" type="button" aria-label={`Seleccionar ${currency.name} · ${currency.symbol}`}
                    tabIndex={currency === selected ? 0 : -1} aria-pressed={currency === selected}
                    onKeyDown={(event) => moveSelection(event, index)}>{currency.symbol}</button></td>
                  <td>{currency.name}</td>
                </tr>)}</tbody>
              </table>
              {visible.length === 0 && <p className="empty compact">No hay monedas para esos filtros.</p>}
            </div>
          </>}
          {action?.kind === 'edit' && <div className="form-fields">
            <h2>{editing ? 'Modificar datos' : 'Nueva moneda'}</h2>
            <label className="form-control">Símbolo<input name="symbol" defaultValue={editing?.symbol ?? ''} readOnly={symbolLocked}
              autoFocus={!symbolLocked} required /></label>
            <label className="form-control">Descripción<input name="name" defaultValue={editing?.name ?? ''}
              autoFocus={symbolLocked} required /></label>
            {symbolLocked && <p className="catalog-picker-help">El símbolo está bloqueado porque la moneda está en uso.</p>}
          </div>}
          {action?.kind === 'remove' && <p>Quitar del catálogo <strong>{action.currency.name} · {action.currency.symbol}</strong>.</p>}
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
