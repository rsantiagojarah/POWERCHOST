import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { amount, type Budget, type Project, type ProjectCatalogs, type Resource } from './model';
import { type PriceHit, type PriceQuery, pricesForSearch, searchPrices } from './price-search';
import './styles/price-search.css';

const pageSize = 12;

interface Props {
  resource: Resource;
  resources: readonly Resource[];
  budget: Budget;
  projects: readonly Project[];
  catalogs?: ProjectCatalogs;
  onAccept: (amount: string) => void;
  onClose: () => void;
}

export function PriceSearchDialog({ resource, resources, budget, projects, catalogs, onAccept, onClose }: Props) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const descriptionField = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<PriceQuery['mode']>('code');
  const [code, setCode] = useState(resource.code);
  const [description, setDescription] = useState(resource.name);
  const [unit, setUnit] = useState(resource.unit);
  const [advanced, setAdvanced] = useState(true);
  const [hits, setHits] = useState(() => searchPrices(pricesForSearch(projects, budget), resources, catalogs, {
    mode: 'code', code: resource.code, description: resource.name, unit: resource.unit, advanced: true,
  }));
  const [page, setPage] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string>();
  const [error, setError] = useState('');
  const pages = Math.max(1, Math.ceil(hits.length / pageSize));
  const visible = hits.slice(page * pageSize, page * pageSize + pageSize);
  const selected = hits.find(hit => hit.key === selectedKey);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function run(event?: FormEvent) {
    event?.preventDefault();
    const found = searchPrices(pricesForSearch(projects, budget), resources, catalogs, { mode, code, description, unit, advanced });
    setHits(found);
    setPage(0);
    setSelectedKey(undefined);
    setError(found.length ? '' : 'No hay precios para esta búsqueda.');
  }

  function choose(hit: PriceHit) {
    if (hit.currency !== budget.currency) {
      setSelectedKey(hit.key);
      setError(`El precio está en ${hit.currency}. Este presupuesto usa ${budget.currency}.`);
      return;
    }
    onAccept(hit.amount);
  }

  function focusMode(next: PriceQuery['mode']) {
    setMode(next);
    (next === 'code' ? codeField : descriptionField).current?.focus();
  }

  function mark(hit: PriceHit) {
    setSelectedKey(hit.key);
    setError(hit.currency === budget.currency ? '' : `El precio está en ${hit.currency}. Este presupuesto usa ${budget.currency}.`);
  }

  return (
    <dialog ref={dialog} className="modal price-search" aria-labelledby={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        const key = event.key.toLowerCase();
        if (key !== '1' && key !== '2') return;
        event.preventDefault();
        event.stopPropagation();
        focusMode(key === '1' ? 'code' : 'description');
      }}>
      <header className="panel-title"><h2 id={title}>Buscar precio</h2>
        <span>{resource.code} · {resource.name}</span></header>
      <form className="price-search-criteria" onSubmit={run}>
        <label><input type="radio" name="price-search-mode" checked={mode === 'code'} onChange={() => focusMode('code')} /> Por código</label>
        <input ref={codeField} className="price-search-code" aria-label="Código" value={code} onChange={(event) => setCode(event.target.value)} />
        <span className="price-search-shortcut">Ctrl+1</span>
        <label><input type="radio" name="price-search-mode" checked={mode === 'description'} onChange={() => focusMode('description')} /> Por descripción</label>
        <input ref={descriptionField} className="price-search-description" aria-label="Descripción de búsqueda" value={description} onChange={(event) => setDescription(event.target.value)} />
        <span>y unidad</span>
        <input className="price-search-unit" aria-label="Unidad de búsqueda" value={unit} onChange={(event) => setUnit(event.target.value)} />
        <span className="price-search-shortcut">Ctrl+2</span>
        <label className="price-search-advanced"><input type="checkbox" checked={advanced} onChange={(event) => setAdvanced(event.target.checked)} /> Utilizar búsqueda avanzada</label>
        <button type="submit" className="primary">Ejecutar búsqueda</button>
      </form>
      {error && <p className="error-text price-search-error" role="alert">{error}</p>}
      <div className="table-scroll price-search-results">
        <table aria-label="Precios encontrados">
          <thead><tr>
            <th>Código</th><th>Descripción</th><th>Unidad</th><th className="numeric">Precio</th><th>Moneda</th>
            <th>IGV</th><th>Ppto</th><th>Presupuesto</th><th>Año</th><th>Mes</th><th>Lugar</th>
          </tr></thead>
          <tbody>{visible.map(hit => (
            <tr key={hit.key} className={hit.key === selectedKey ? 'selected' : undefined} aria-selected={hit.key === selectedKey}
              onClick={() => mark(hit)} onDoubleClick={() => choose(hit)}>
              <td className="code">{hit.code}</td><td title={hit.name}>{hit.name}</td><td>{hit.unit}</td>
              <td className="numeric">{amount(hit.amount)}</td><td>{hit.currency}</td><td>{hit.igv}</td>
              <td className="code">{hit.budgetCode}</td><td title={hit.budgetName}>{hit.budgetName}</td>
              <td>{hit.year}</td><td>{hit.month}</td><td title={hit.place}>{hit.place}</td>
            </tr>
          ))}</tbody>
        </table>
        {!hits.length && <p className="empty compact">No hay precios para esta búsqueda.</p>}
      </div>
      <div className="dialog-actions">
        {pages > 1 && <>
          <span className="price-search-page">{page + 1} de {pages}</span>
          <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Anterior</button>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}>Siguiente</button>
        </>}
        <button type="button" className="primary" disabled={!selected || selected.currency !== budget.currency}
          onClick={() => selected && choose(selected)}>Aceptar</button>
        <button type="button" onClick={onClose}>Cancelar</button>
      </div>
    </dialog>
  );
}
