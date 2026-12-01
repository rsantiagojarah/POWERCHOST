import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { describeError } from './bridge';
import { readDecimal } from './inline-decimal';
import type { Folder, Project, ProjectCatalogs, ProjectSettings } from './model';
import { projectCurrencies, projectCurrencyOptions, projectLocationLabel } from './project-catalog-data';
import { ProjectBudgetFields } from './project-budget-fields';
import { ProjectCatalogPicker } from './project-catalog-picker';
import { ProjectCurrencyPicker } from './project-currency-picker';
import './styles/project-form.css';

export interface ProjectFormValues {
  name: string;
  client: string;
  location: string;
  folder_id: string;
  settings: ProjectSettings;
}

interface ProjectFormProps {
  project?: Project;
  folders: Folder[];
  catalogs: ProjectCatalogs;
  protectedClientIds?: ReadonlySet<string>;
  protectedLocationIds?: ReadonlySet<string>;
  protectedCurrencyCodes?: ReadonlySet<string>;
  apply: (fields: ProjectFormValues, catalogs: ProjectCatalogs) => void;
  close: () => void;
}

type Lookup = 'client' | 'location' | 'currency';
const emptyIds = new Set<string>();

function localDay(now = new Date()): string {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function ProjectForm({ project, folders, catalogs, protectedClientIds = emptyIds, protectedLocationIds = emptyIds,
  protectedCurrencyCodes = emptyIds, apply, close }: ProjectFormProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLTextAreaElement>(null);
  const lookupOpener = useRef<HTMLButtonElement | null>(null);
  const submitting = useRef(false);
  const id = useId();
  const settings = project?.settings;
  const firstBudget = project?.budgets[0];
  const initialCurrency = settings?.default_currency || firstBudget?.currency || 'PEN';
  const inheritedHours = Number(settings?.default_workday_hours || firstBudget?.workday_hours || '8');
  const initialHours = inheritedHours > 0 && inheritedHours <= 24 ? String(inheritedHours) : '8';
  const [catalogDraft, setCatalogDraft] = useState(catalogs);
  const [currency, setCurrency] = useState(initialCurrency);
  const [lookup, setLookup] = useState<Lookup>();
  const [error, setError] = useState('');
  const [date, setDate] = useState(() => settings?.cost_date ?? (project ? '' : localDay()));
  const [client, setClient] = useState(() => ({ id: settings?.client_id ?? null,
    label: catalogs.clients.find((entry) => entry.id === settings?.client_id)?.name ?? project?.client ?? '' }));
  const [location, setLocation] = useState(() => ({ id: settings?.location_id ?? null,
    label: projectLocationLabel(catalogs.locations.find((entry) => entry.id === settings?.location_id)) || project?.location || '' }));

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  useEffect(() => {
    if (lookup || !lookupOpener.current) return;
    lookupOpener.current.focus();
    lookupOpener.current = null;
  }, [lookup]);

  function openLookup(kind: Lookup, opener: HTMLButtonElement) {
    lookupOpener.current = opener;
    setLookup(kind);
  }

  function applyLookup(selectedId: string | null, nextCatalogs: ProjectCatalogs) {
    if (lookup === 'client') {
      const entry = nextCatalogs.clients.find((item) => item.id === selectedId);
      setClient({ id: entry?.id ?? null, label: entry?.name ?? '' });
    } else if (lookup === 'location') {
      const entry = nextCatalogs.locations.find((item) => item.id === selectedId);
      setLocation({ id: entry?.id ?? null, label: projectLocationLabel(entry) });
    }
    setCatalogDraft(nextCatalogs);
    setLookup(undefined);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || lookup) return;
    const data = new FormData(event.currentTarget);
    const value = (field: string) => String(data.get(field) ?? '').trim();
    const name = value('name');
    const hours = readDecimal(value('default_workday_hours'), 6);
    const letterhead = [value('letterhead_left'), value('letterhead_right')];
    if (!name) { setError('Completa el nombre de la obra.'); return; }
    if (hours === null || Number(hours) <= 0 || Number(hours) > 24) {
      setError('La jornada laboral debe ser mayor que cero y de hasta 24 horas.');
      return;
    }
    if ((!project || date) && !isCalendarDay(date)) {
      setError('Selecciona una fecha de costos válida.');
      return;
    }
    if (letterhead.join('').replaceAll('&', '&&').length > 251) {
      setError('Reduce los textos del membrete para que entren en el encabezado de Excel.');
      return;
    }
    submitting.current = true;
    try {
      apply({ name, client: client.label.trim(), location: location.label.trim(), folder_id: value('folder_id'),
        settings: {
          client_id: client.id, location_id: location.id, locality: value('locality'), cost_date: date || null,
          default_currency: value('default_currency'), default_workday_hours: hours,
          analysis_group: value('analysis_group'), letterhead_left: letterhead[0],
          letterhead_right: letterhead[1], direct_administration: data.has('direct_administration'),
          consecutive_items: data.has('consecutive_items'),
        },
      }, catalogDraft);
      close();
    } catch (failure) {
      submitting.current = false;
      setError(describeError(failure));
    }
  }

  return (
    <dialog ref={dialog} className="modal project-form" aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!lookup && !submitting.current) close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      <form onSubmit={submit} onChange={() => setError('')}>
        <header className="panel-title"><h2 id={`${id}-title`}>{project ? 'Editar obra' : 'Nueva obra'}</h2></header>
        <div className="dialog-body form-fields project-form-body">
          <div className="project-form-grid">
            <label className="form-control">Código del proyecto
              <input className="code" value={project?.group_number == null ? '(Auto)' : String(project.group_number).padStart(4, '0')} readOnly />
            </label>
            <label className="form-control">Carpeta
              <select name="folder_id" defaultValue={project?.folder_id ?? ''}>
                <option value="">Sin carpeta</option>
                {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
              </select>
            </label>
            <div className="form-control project-form-wide">
              <label htmlFor={`${id}-name`}>Nombre de la obra</label>
              <div className="project-form-lookup">
                <textarea ref={nameInput} id={`${id}-name`} name="name" defaultValue={project?.name} required autoFocus rows={2} maxLength={240} />
                <button type="button" onClick={() => {
                  const input = nameInput.current;
                  if (input) { input.value = input.value.toLocaleUpperCase('es'); input.focus(); }
                }}>Mayúsculas</button>
              </div>
            </div>
            <div className="form-control project-form-wide">
              <label htmlFor={`${id}-client`}>Cliente</label>
              <div className="project-form-lookup">
                <input id={`${id}-client`} value={client.label} maxLength={240}
                  onChange={(event) => setClient({ id: null, label: event.target.value })} />
                <button type="button" onClick={(event) => openLookup('client', event.currentTarget)}>Buscar cliente</button>
              </div>
            </div>
            <div className="form-control project-form-wide">
              <label htmlFor={`${id}-location`}>Ubicación</label>
              <div className="project-form-lookup">
                <input id={`${id}-location`} value={location.label} maxLength={240}
                  onChange={(event) => setLocation({ id: null, label: event.target.value })} />
                <button type="button" onClick={(event) => openLookup('location', event.currentTarget)}>Buscar ubicación</button>
              </div>
            </div>
            <label className="form-control">Localidad (opcional)
              <input name="locality" defaultValue={settings?.locality} maxLength={240} />
            </label>
            <label className="form-control">Grupo para análisis
              <input name="analysis_group" defaultValue={settings?.analysis_group} maxLength={240} />
            </label>
          </div>
          <ProjectBudgetFields id={id} editing={Boolean(project)} settings={settings} date={date} hours={initialHours}
            currency={currency} currencies={projectCurrencyOptions(catalogDraft, currency)} onDate={setDate}
            onToday={() => { setDate(localDay()); setError(''); }} onCurrency={setCurrency}
            openCurrency={(opener) => openLookup('currency', opener)} />
          <fieldset className="project-form-section">
            <legend>Membrete (opcional)</legend>
            <div className="project-form-grid">
              <label className="form-control">Membrete izquierdo
                <input name="letterhead_left" defaultValue={settings?.letterhead_left} maxLength={240} />
              </label>
              <label className="form-control">Membrete derecho
                <input name="letterhead_right" defaultValue={settings?.letterhead_right} maxLength={240} />
              </label>
            </div>
          </fieldset>
          {error && <p className="error-text" role="alert">{error}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" onClick={close}>Cancelar</button>
          <button className="primary" type="submit">Aplicar</button>
        </footer>
      </form>
      {lookup === 'currency' && <ProjectCurrencyPicker currencies={projectCurrencies(catalogDraft)} selectedCode={currency}
        protectedCodes={protectedCurrencyCodes} close={() => setLookup(undefined)} accept={(selectedCode, currencies) => {
          setCurrency(selectedCode);
          setCatalogDraft((previous) => ({ ...previous, currencies }));
          setLookup(undefined);
        }} />}
      {lookup && lookup !== 'currency' && <ProjectCatalogPicker kind={lookup} catalogs={catalogDraft}
        selectedId={lookup === 'client' ? client.id : location.id}
        protectedIds={lookup === 'client' ? protectedClientIds : protectedLocationIds}
        accept={applyLookup} close={() => setLookup(undefined)} />}
    </dialog>
  );
}
