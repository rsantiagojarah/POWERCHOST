import type { ProjectSettings } from './model';

interface ProjectBudgetFieldsProps {
  id: string;
  editing: boolean;
  settings?: ProjectSettings | null;
  date: string;
  hours: string;
  currency: string;
  currencies: { value: string; label: string }[];
  onDate: (date: string) => void;
  onToday: () => void;
  onCurrency: (currency: string) => void;
  openCurrency: (opener: HTMLButtonElement) => void;
}

export function ProjectBudgetFields({ id, editing, settings, date, hours, currency, currencies,
  onDate, onToday, onCurrency, openCurrency }: ProjectBudgetFieldsProps) {
  return (
    <fieldset className="project-form-section">
      <legend>Configuración del presupuesto</legend>
      {editing && <p className="project-form-help">Estos valores se aplican al crear revisiones nuevas.</p>}
      <div className="project-form-grid project-form-budget">
        <div className="form-control">
          <label htmlFor={`${id}-date`}>Costo a</label>
          <div className="project-form-lookup">
            <input id={`${id}-date`} type="date" value={date} required={!editing} max="9999-12-31"
              onChange={(event) => onDate(event.target.value)} />
            <button type="button" onClick={onToday}>Hoy</button>
          </div>
        </div>
        <label className="form-control">Horas por jornada
          <input name="default_workday_hours" defaultValue={hours} required inputMode="decimal" maxLength={26} />
        </label>
        <div className="form-control">
          <label htmlFor={`${id}-currency`}>Moneda</label>
          <div className="project-form-lookup">
            <select id={`${id}-currency`} name="default_currency" value={currency} required
              onChange={(event) => onCurrency(event.target.value)}>
              {currencies.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button type="button" onClick={(event) => openCurrency(event.currentTarget)}>Administrar monedas</button>
          </div>
        </div>
      </div>
      <label className="project-form-check">
        <input type="checkbox" name="direct_administration" defaultChecked={settings?.direct_administration ?? false}
          aria-describedby={`${id}-direct-help`} />
        <span>Presupuesto por administración directa</span>
      </label>
      <p className="project-form-help" id={`${id}-direct-help`}>Agrega el IGV al precio base de cada insumo.</p>
      <label className="project-form-check">
        <input type="checkbox" name="consecutive_items" defaultChecked={settings?.consecutive_items ?? !editing} />
        <span>Ítems correlativos entre subpresupuestos</span>
      </label>
    </fieldset>
  );
}
