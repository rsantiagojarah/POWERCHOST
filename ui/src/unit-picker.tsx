import { useEffect, useId, useRef, useState } from 'react';
import type { UnitChoice } from './units';
import './styles/unit-picker.css';

interface UnitPickerProps {
  choices: readonly UnitChoice[];
  value: string;
  onClose: (value?: string) => void;
}

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
}

export function UnitPicker({ choices, value, onClose }: UnitPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [selectedValue, setSelectedValue] = useState(value);
  const codeQuery = searchKey(code);
  const descriptionQuery = searchKey(description);
  const visible = choices.filter((unit) =>
    searchKey(unit.code).includes(codeQuery) && searchKey(unit.description).includes(descriptionQuery));
  const selected = visible.find((unit) => unit.value === selectedValue) ?? visible[0];

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  function close(value?: string) {
    dialog.current?.close();
    onClose(value);
  }

  return (
    <dialog className="modal unit-picker" aria-labelledby={title} ref={dialog}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (selected) close(selected.value);
      }}>
        <header className="panel-title"><h2 id={title}>Unidades</h2></header>
        <div className="dialog-body">
          <div className="unit-picker-filters">
            <label>Código <input type="search" value={code} autoFocus
              onChange={(event) => setCode(event.target.value)} /></label>
            <label>Descripción <input type="search" value={description}
              onChange={(event) => setDescription(event.target.value)} /></label>
          </div>
          <div className="table-scroll">
            <table aria-label="Unidades disponibles">
              <thead><tr><th scope="col">Código</th><th scope="col">Descripción</th></tr></thead>
              <tbody>{visible.map((unit) => (
                <tr className={unit === selected ? 'selected' : undefined}
                  key={unit.value} onClick={() => setSelectedValue(unit.value)}
                  onDoubleClick={() => close(unit.value)}>
                  <td className="code"><button type="button" className="text-button"
                    aria-pressed={unit === selected}>{unit.code}</button></td>
                  <td>{unit.description}</td>
                </tr>
              ))}</tbody>
            </table>
            {!visible.length && <p className="empty compact">No hay unidades que coincidan con los filtros.</p>}
          </div>
        </div>
        <footer className="dialog-actions">
          <button type="button" onClick={() => close()}>Cancelar</button>
          <button type="submit" className="primary" disabled={!selected}>Aceptar</button>
        </footer>
      </form>
    </dialog>
  );
}
