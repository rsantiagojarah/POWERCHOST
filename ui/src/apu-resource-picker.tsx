import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { OpenDialog } from './dialog';
import { amount, resourceKinds, type Budget, type Resource } from './model';
import { resourceCodeColumns } from './resource-code';
import { readResource, resourceFields } from './resource-fields';
import { useResourceUsage } from './resource-usage';
import type { RecalculationSnapshot } from './workspace';

interface ApuResourcePickerProps {
  budget: Budget;
  subId: string;
  resources: Resource[];
  usageSnapshot?: RecalculationSnapshot;
  analysisName: string;
  open: OpenDialog;
  insert: (resource: Resource, register?: boolean) => void;
  close: () => void;
  children: ReactNode;
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

function usageAmount(value: string | null | undefined) {
  return value === null ? <span className="apu-pending">???</span> : amount(value);
}

export function ApuResourcePicker({ budget, subId, resources, usageSnapshot, analysisName, open, insert, close, children }: ApuResourcePickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState('');
  const [unifiedIndex, setUnifiedIndex] = useState('');
  const [unit, setUnit] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const usage = useResourceUsage(usageSnapshot?.budget ?? budget, usageSnapshot?.resources ?? resources, subId);
  const money = new Map(budget.prices.map((price) => [price.resource_id, price.amount]));
  const codeQuery = normalize(code);
  const descriptionQuery = normalize(description);
  const indexQuery = normalize(unifiedIndex);
  const unitQuery = normalize(unit);
  const visible = resources.map((resource) => ({ resource, ...resourceCodeColumns(resource) }))
    .filter(({ resource, index }) => (!kind || resource.kind === kind) &&
      normalize(resource.code).includes(codeQuery) && normalize(resource.name).includes(descriptionQuery) &&
      normalize(index).includes(indexQuery) && normalize(resource.unit).includes(unitQuery));
  const selected = visible.find(({ resource }) => resource.id === selectedId)?.resource;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function createResource() {
    open({
      title: 'Datos del insumo',
      action: 'Crear e insertar',
      fields: resourceFields(resources),
      apply(values) {
        const resource = readResource(values, resources);
        if (typeof resource === 'string') return resource;
        insert(resource, true);
        setCode('');
        setDescription('');
        setKind('');
        setUnifiedIndex('');
        setUnit('');
        setSelectedId(resource.id);
      },
    });
  }

  return (
    <dialog ref={dialog} className="modal apu-picker" aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onKeyDown={(event) => {
        if (!event.ctrlKey || event.key.toLowerCase() !== 'n') return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) createResource();
      }}>
      <header className="panel-title"><h2 id={title}>Insertar insumo</h2>
        <span>{usageSnapshot ? 'Recálculo pendiente' : 'Cantidades del subpresupuesto activo'}</span>
      </header>
      <div className="view-tools apu-picker-filters">
        <label>Índice unificado <input type="search" value={unifiedIndex} onChange={(event) => setUnifiedIndex(event.target.value)} /></label>
        <label>Id <input type="search" title="Id o código completo" autoFocus value={code} onChange={(event) => setCode(event.target.value)} /></label>
        <label>Descripción <input type="search" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        <label>Unidad <input type="search" value={unit} onChange={(event) => setUnit(event.target.value)} /></label>
        <label>Tipo <select value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(resourceKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button type="button" aria-keyshortcuts="Control+N" title="Ctrl+N" onClick={createResource}>Nuevo insumo</button>
      </div>
      <div className="table-scroll apu-picker-catalog">
        <table aria-label="Resultados de insumos">
          <thead><tr><th scope="col"><abbr title="Índice unificado">IU</abbr></th><th scope="col">Id</th><th scope="col">Tipo</th>
            <th scope="col">Nombre del insumo</th><th scope="col">Unidad</th>
            <th scope="col" className="numeric">Cantidad</th><th scope="col" className="numeric">Precio ({budget.currency})</th>
            <th scope="col" className="numeric">Parcial ({budget.currency})</th></tr></thead>
          <tbody>{visible.map(({ resource, index, identifier }) => {
            const contribution = usage?.rows?.get(resource.id);
            return (
              <tr key={resource.id} className={resource.id === selected?.id ? 'selected' : undefined}
                onClick={() => setSelectedId(resource.id)} onDoubleClick={() => insert(resource)}>
                <td className="code">{index}</td>
                <td className="code" title={resource.code}>{identifier}</td>
                <td>{resourceKinds[resource.kind]}</td>
                <td><button type="button" className="text-button" aria-pressed={resource.id === selected?.id}
                  onClick={() => setSelectedId(resource.id)}>{resource.name}</button></td>
                <td>{resource.unit}</td>
                <td className="numeric">{usageAmount(contribution?.quantity)}</td>
                <td className="numeric">{money.has(resource.id) ? amount(money.get(resource.id)) : <span className="apu-pending">???</span>}</td>
                <td className="numeric">{usageAmount(contribution?.partial)}</td>
              </tr>
            );
          })}</tbody>
        </table>
        {!visible.length && <p className="empty compact">No hay insumos que coincidan con los filtros.</p>}
        {!usage && <p className="empty compact" role="status">Calculando el uso de insumos…</p>}
        {usage?.error && <p className="empty compact apu-pending" role="alert">No se pudo calcular el uso de insumos. {usage.error}</p>}
      </div>
      <section className="apu-picker-preview" aria-label="Vista previa del análisis de costos">
        <header className="panel-title"><h2>Vista previa del análisis de costos</h2><span>{analysisName}</span></header>
        {children}
      </section>
      <footer className="dialog-actions">
        <button type="button" className="primary" disabled={!selected} onClick={() => selected && insert(selected)}>Insertar insumo</button>
        <button type="button" onClick={close}>Cerrar</button>
      </footer>
    </dialog>
  );
}
