import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { describeError } from './bridge';
import { readDecimal } from './inline-decimal';
import { UnitPicker } from './unit-picker';
import { UnifiedIndexPicker } from './unified-index-picker';
import { UnifiedIndexInput } from './unified-index-input';
import type { UnitChoice } from './units';
import type { ProjectCatalogs, Resource } from './model';
import { normalizeUnifiedIndex } from './unified-indices';

export interface Option {
  value: string;
  label: string;
}

export interface Field {
  name: string;
  label: string;
  value?: string | null;
  required?: boolean;
  readOnly?: boolean;
  decimals?: number;
  options?: Option[];
  unitChoices?: readonly UnitChoice[];
  unifiedIndexLookup?: { catalogs: ProjectCatalogs; resources: readonly Resource[]; persistedIndex?: string | null };
}

export interface DialogRequest {
  title: string;
  description?: string;
  action?: string;
  danger?: boolean;
  fields?: Field[];
  apply: (values: Record<string, string>, catalogs?: ProjectCatalogs) => string | void | Promise<string | void>;
}

export type OpenDialog = (request: DialogRequest) => void;

interface UnitLookup {
  fieldName: string;
  choices: readonly UnitChoice[];
  value: string;
}

export function FormDialog({ request, close }: { request: DialogRequest; close: () => void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [unitValues, setUnitValues] = useState<Record<string, string>>({});
  const [unitLookup, setUnitLookup] = useState<UnitLookup>();
  const [indexLookup, setIndexLookup] = useState<{ fieldName: string; value: string;
    catalogs: ProjectCatalogs; resources: readonly Resource[]; persistedIndex?: string | null }>();
  const [indexCatalogs, setIndexCatalogs] = useState<ProjectCatalogs>();
  const submitting = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function setUnitValue(name: string, value: string) {
    setUnitValues((current) => ({ ...current, [name]: value }));
  }

  function openUnits(field: Field, value: string) {
    if (!field.unitChoices) return;
    const options = field.options;
    const choices = options ? field.unitChoices.filter((unit) =>
      options.some((option) => option.value === unit.value)) : field.unitChoices;
    setUnitLookup({ fieldName: field.name, choices, value });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    for (const field of request.fields ?? []) {
      let value = String(data.get(field.name) ?? '').trim();
      if (!value && field.required !== false) {
        setError(`Completa ${field.label.toLocaleLowerCase('es')}.`);
        return;
      }
      if (field.unifiedIndexLookup && value && !normalizeUnifiedIndex(value)
        && value !== field.unifiedIndexLookup.persistedIndex?.trim()) {
        setError('Selecciona un índice de las sugerencias o del buscador para usar su código.');
        return;
      }
      if (value && field.decimals !== undefined) {
        const parsed = readDecimal(value, field.decimals);
        if (parsed === null) {
          setError(`${field.label} admite un número positivo o cero con hasta ${field.decimals} decimales.`);
          return;
        }
        value = parsed;
      }
      values[field.name] = value;
    }
    submitting.current = true;
    setPending(true);
    try {
      const problem = await request.apply(values, indexCatalogs);
      if (problem) setError(problem);
      else close();
    } catch (error) {
      setError(describeError(error));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className={`modal${request.fields?.some((field) => field.unifiedIndexLookup) ? ' resource-form' : ''}`}
      aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault();
      if (!submitting.current) close();
    }}>
      <form onSubmit={(event) => void submit(event)}>
        <header className="panel-title"><h2 id={titleId}>{request.title}</h2></header>
        <div className="dialog-body">
          {request.description && <p>{request.description}</p>}
          <div className="form-fields">
            {request.fields?.map((field) => {
              const value = unitValues[field.name] ?? field.value ?? '';
              const hasLookup = Boolean(field.unitChoices || field.unifiedIndexLookup);
              const inputProps = {
                id: `form-${field.name}`, name: field.name, disabled: pending, required: field.required !== false,
                ...(hasLookup ? {
                  value,
                  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setUnitValue(field.name, event.target.value),
                } : { defaultValue: value }),
              };
              const input = field.unifiedIndexLookup ? (
                <UnifiedIndexInput id={inputProps.id} name={field.name} value={value}
                  catalogs={indexCatalogs ?? field.unifiedIndexLookup.catalogs} disabled={pending}
                  required={field.required !== false} onChange={(next) => setUnitValue(field.name, next)}
                  onLookup={() => setIndexLookup({ fieldName: field.name, value,
                    catalogs: indexCatalogs ?? field.unifiedIndexLookup!.catalogs,
                    resources: field.unifiedIndexLookup!.resources,
                    persistedIndex: field.unifiedIndexLookup!.persistedIndex })} />
              ) : field.options ? (
                <select {...inputProps}>
                  {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              ) : (
                <input {...inputProps} readOnly={field.readOnly} maxLength={field.decimals ? 26 : 240}
                  inputMode={field.decimals ? 'decimal' : 'text'} autoComplete="off" />
              );
              return (
                <div className="form-control" key={field.name}>
                  <label htmlFor={inputProps.id}>{field.label}</label>
                  {field.unifiedIndexLookup ? input : field.unitChoices ? (
                    <div className="unit-field">
                      {input}
                      {field.unitChoices && <button type="button" disabled={pending}
                        onClick={() => openUnits(field, value)}>Buscar unidad</button>}
                    </div>
                  ) : input}
                </div>
              );
            })}
          </div>
          {error && <p className="error-text" role="alert">{error}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" disabled={pending} onClick={close}>Cancelar</button>
          <button className={request.danger ? 'danger' : 'primary'} disabled={pending} type="submit">
            {pending ? 'Procesando…' : request.action ?? 'Aplicar'}
          </button>
        </footer>
      </form>
      {unitLookup && <UnitPicker choices={unitLookup.choices} value={unitLookup.value} onClose={(value) => {
        if (value !== undefined) setUnitValue(unitLookup.fieldName, value);
        setUnitLookup(undefined);
      }} />}
      {indexLookup && <UnifiedIndexPicker catalogs={indexLookup.catalogs} resources={indexLookup.resources}
        value={indexLookup.value} persistedValue={indexLookup.persistedIndex} onClose={(selection) => {
          if (selection) {
            setUnitValue(indexLookup.fieldName, selection.code);
            setIndexCatalogs(selection.catalogs);
          }
          setIndexLookup(undefined);
        }} />}
    </dialog>
  );
}
