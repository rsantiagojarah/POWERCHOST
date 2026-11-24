import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { analysisGroup } from './analysis-catalog';
import { describeError } from './bridge';
import { readDecimal } from './inline-decimal';
import { amount, resourceKinds, type Budget, type Id, type Project, type Resource } from './model';
import './styles/resource-replacement-dialog.css';

interface ResourceReplacementDialogProps {
  source: Resource;
  resources: Resource[];
  budget: Budget;
  project?: Project;
  apply: (sourceId: Id, destinationId: Id, factor: string) => Promise<void>;
  close: () => void;
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

export function ResourceReplacementDialog({ source, resources, budget, project, apply, close }: ResourceReplacementDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const title = useId();
  const [query, setQuery] = useState('');
  const [destinationId, setDestinationId] = useState<Id>();
  const [factor, setFactor] = useState('1');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const destination = resources.find(({ id }) => id === destinationId);
  const prices = useMemo(() => new Map(budget.prices.map(({ resource_id, amount }) => [resource_id, amount])), [budget.prices]);
  const candidates = useMemo(() => resources.filter(({ id }) => id !== source.id).map((resource) =>
    ({ resource, search: normalize(`${resource.code} ${resource.name}`) })), [resources, source.id]);
  const search = normalize(query);
  const visible = candidates.filter((candidate) => candidate.search.includes(search));
  const normalizedFactor = readDecimal(factor, 6);
  const positiveFactor = normalizedFactor !== null && /[1-9]/.test(normalizedFactor) ? normalizedFactor : null;
  const scope = project ? `${project.name} · ${analysisGroup(project)} · ${budget.name}` : budget.name;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !destination) return;
    if (positiveFactor === null) {
      setError('Ingresa un factor mayor que cero con hasta seis decimales.');
      return;
    }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      await apply(source.id, destination.id, positiveFactor);
      close();
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className="modal resource-replacement" aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!submitting.current) close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      <form onSubmit={(event) => void submit(event)}>
        <header className="panel-title"><h2 id={title}>Reemplazar insumo</h2></header>
        <div className="dialog-body form-fields">
          <p><strong>Revisión</strong> · {scope}</p>
          <p><strong>Origen</strong> · {source.code} · {source.name} · {source.unit}</p>
          <label className="form-control">Buscar insumo de destino
            <input autoFocus type="search" value={query} disabled={pending} placeholder="Código o descripción"
              onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
              onChange={(event) => {
                setQuery(event.target.value);
                setDestinationId(undefined);
                setError('');
              }} />
          </label>
          <div className="table-scroll resource-replacement-options">
            <table aria-label="Insumos de destino">
              <thead><tr><th scope="col">Código</th><th scope="col">Descripción</th><th scope="col">Unidad</th>
                <th scope="col">Tipo</th><th scope="col" className="numeric">Precio ({budget.currency})</th></tr></thead>
              <tbody>{visible.map(({ resource }) => (
                <tr key={resource.id} className={resource.id === destinationId ? 'selected' : undefined}>
                  <td className="code">{resource.code}</td>
                  <td><button type="button" className="text-button" aria-label={`Seleccionar ${resource.name}`}
                    aria-pressed={resource.id === destinationId} disabled={pending}
                    onClick={() => { setDestinationId(resource.id); setError(''); }}>{resource.name}</button></td>
                  <td>{resource.unit}</td><td>{resourceKinds[resource.kind]}</td>
                  <td className="numeric">{prices.has(resource.id) ? amount(prices.get(resource.id)) : 'Pendiente'}</td>
                </tr>
              ))}</tbody>
            </table>
            {!visible.length && <p className="empty compact">No hay insumos de destino que coincidan con la búsqueda.</p>}
          </div>
          <div className="resource-replacement-factor">
            <label className="form-control">Factor de conversión
              <input inputMode="decimal" value={factor} maxLength={26} disabled={pending}
                onChange={(event) => { setFactor(event.target.value); setError(''); }} />
            </label>
            {destination && positiveFactor !== null && (
              <p>Equivalencia <strong>{amount(positiveFactor, 0)} {destination.unit} = 1 {source.unit}</strong></p>
            )}
          </div>
          <p>El reemplazo abarca todos los análisis de esta revisión que usan el insumo de origen.</p>
          {error && <p role="alert" className="error-text">{error}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" disabled={pending} onClick={close}>Cancelar</button>
          <button type="submit" className="primary" disabled={pending || !destination}>{pending ? 'Aplicando…' : 'Reemplazar'}</button>
        </footer>
      </form>
    </dialog>
  );
}
