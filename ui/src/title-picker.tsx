import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { OpenDialog } from './dialog';
import { newId } from './model';
import type { TitleCatalogReceipt, TitleCatalogService, TitleTemplate } from './title-catalog';
import { TitlePickerTable } from './title-picker-table';
import './styles/title-picker.css';

interface Props {
  catalog: TitleCatalogService;
  subtitle: boolean;
  open: OpenDialog;
  close: () => void;
  write: () => void;
  accept: (name: string, entry: TitleTemplate) => string | void;
}

export function TitlePicker({ catalog, subtitle, open, close, write, accept }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [selected, setSelected] = useState<TitleTemplate>();
  const [filters, setFilters] = useState({ code: '', description: '' });
  const [error, setError] = useState('');
  const select = useCallback((entry?: TitleTemplate) => setSelected(entry), []);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function saved(receipt: TitleCatalogReceipt) {
    setSelected(receipt.catalog.entries.find((entry) => entry.id === receipt.selected_id));
    setFilters({ code: '', description: '' });
    setError('');
  }

  function form(entry?: TitleTemplate, duplicate = false) {
    const editing = entry && !duplicate;
    const id = editing ? entry.id : newId();
    open({ title: editing ? 'Editar título del catálogo' : duplicate ? 'Duplicar título del catálogo' : 'Nuevo título del catálogo',
      description: 'Se guarda en el catálogo común al confirmar. Aceptar en el buscador lo inserta en el presupuesto.',
      fields: [
        { name: 'code', label: 'Código del catálogo', value: editing ? entry.code : 'Automático', readOnly: true },
        { name: 'name', label: 'Descripción', value: entry?.name },
      ],
      apply: async ({ name }) => { saved(await catalog.update({ kind: editing ? 'update' : 'create', id, name })); },
    });
  }

  function remove() {
    if (!selected) return;
    const entry = selected;
    open({ title: 'Eliminar título del catálogo', action: 'Eliminar', danger: true,
      description: `Se eliminará ${entry.code} · ${entry.name} del catálogo. Los títulos ya insertados en presupuestos se conservan.`,
      apply: async () => { saved(await catalog.update({ kind: 'remove', id: entry.id })); },
    });
  }

  function insert(entry: TitleTemplate) {
    const problem = accept(entry.name, entry);
    if (problem) setError(problem);
    else close();
  }

  return <dialog ref={dialog} className="modal title-picker" aria-labelledby={title}
    onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="panel-title"><h2 id={title}>Buscador de títulos</h2><span>Insertar {subtitle ? 'subtítulo' : 'título'}</span></header>
    <div className="title-picker-body">
      <aside className="insertion-bar" aria-label="Administrar catálogo de títulos">
        <button disabled={!selected} onClick={() => selected && form(selected, true)}>Duplicar</button>
        <button onClick={() => form()}>Nuevo</button>
        <div className="tool-separator" />
        <button disabled={!selected} onClick={() => selected && form(selected)}>Editar datos</button>
        <button disabled={!selected} onClick={remove}>Eliminar</button>
      </aside>
      <div className="title-picker-main">
        <TitlePickerTable entries={catalog.entries} selectedId={selected?.id} {...filters} select={select} accept={insert}
          filter={(field, value) => setFilters((current) => ({ ...current, [field]: value }))} />
        {error && <p role="alert" className="error-text">{error}</p>}
        <footer className="dialog-actions"><button className="manual-title" onClick={write}>Escribir</button>
          <button className="primary" disabled={!selected} onClick={() => selected && insert(selected)}>Aceptar</button>
          <button onClick={close}>Cancelar</button></footer>
      </div>
    </div>
  </dialog>;
}
