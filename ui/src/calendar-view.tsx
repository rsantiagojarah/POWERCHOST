import { useState } from 'react';
import { amount } from './model';
import type { CalendarOptions, CalendarPreview } from './planning-api';

export function displayDate(value: string): string {
  const date = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return date ? `${date[3]}/${date[2]}/${date[1]}` : value;
}

export function CalendarOptionsForm({ disabled, onPreview, onExport, reset }: {
  disabled: boolean;
  onPreview: (options: CalendarOptions) => void;
  onExport: (options: CalendarOptions) => void;
  reset: () => void;
}) {
  const [days, setDays] = useState('30');
  const [cuts, setCuts] = useState('');
  const [custom, setCustom] = useState(false);
  const [error, setError] = useState('');

  function submit(apply: (options: CalendarOptions) => void) {
    const period_days = Number(days);
    if (!Number.isSafeInteger(period_days) || period_days < 1) {
      setError('Indica un número entero positivo de días.');
      return;
    }
    const cut_dates = custom ? cuts.split(/[,\s;]+/).filter(Boolean) : [];
    if (custom && (!cut_dates.length || cut_dates.some((date) => !/^\d{4}-\d{2}-\d{2}$/.test(date)))) {
      setError('Escribe las fechas de corte en formato AAAA-MM-DD separadas por espacios o comas.');
      return;
    }
    setError('');
    apply({ period_days, cut_dates });
  }

  return (
    <div className="view-tools calendar-options">
      <label>Cortes <select value={custom ? 'custom' : 'days'} disabled={disabled} onChange={(event) => {
        setCustom(event.target.value === 'custom'); setError(''); reset();
      }}><option value="days">Periodos fijos</option><option value="custom">Fechas de corte</option></select></label>
      {custom ? <label>Fechas <input value={cuts} placeholder="2026-12-31, 2027-01-31" disabled={disabled}
        onChange={(event) => { setCuts(event.target.value); setError(''); reset(); }} /></label> :
        <label>Días por periodo <input type="number" min={1} step={1} value={days} disabled={disabled} className="number-input"
          onChange={(event) => { setDays(event.target.value); setError(''); reset(); }} /></label>}
      <button onClick={() => submit(onPreview)} disabled={disabled}>Previsualizar</button>
      <button className="primary" onClick={() => submit(onExport)} disabled={disabled}>Exportar calendario</button>
      {error && <span className="error-text" role="alert">{error}</span>}
    </div>
  );
}

const PAGE_SIZE = 80;

export function CalendarTable({ preview, currency }: { preview: CalendarPreview; currency: string }) {
  const [page, setPage] = useState(0);
  const lastPage = Math.max(0, Math.ceil(preview.rows.length / PAGE_SIZE) - 1);
  const start = page * PAGE_SIZE;
  return (
    <>
      {lastPage > 0 && <div className="view-tools pagination">
        <button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
        <span>{start + 1}–{Math.min(start + PAGE_SIZE, preview.rows.length)} de {preview.rows.length} partidas</span>
        <button disabled={page === lastPage} onClick={() => setPage(page + 1)}>Siguiente</button>
      </div>}
      <div className="table-scroll calendar-preview">
        <table aria-label="Vista previa del calendario valorizado">
          <thead><tr><th>Ítem</th><th>Descripción</th><th>Und.</th><th className="numeric">Metrado</th>
            <th className="numeric">P. unitario</th><th className="numeric">Parcial ({currency})</th>
            {preview.periods.map((period) => <th key={period.start} className="numeric">
              {displayDate(period.start)} – {displayDate(period.finish)}<br />{period.days} días</th>)}
          </tr></thead>
          <tbody>
            {preview.rows.slice(start, start + PAGE_SIZE).map((row, index) => <tr key={`${start + index}-${row.code}`}>
              <td className="code">{row.code}</td><td>{row.name}</td><td>{row.unit}</td>
              <td className="numeric">{amount(row.quantity, 0)}</td><td className="numeric">{amount(row.unit_price)}</td>
              <td className="numeric">{amount(row.partial)}</td>
              {row.values.map((value, index) => <td key={preview.periods[index]?.start ?? index} className="numeric">{amount(value)}</td>)}
            </tr>)}
          </tbody>
          <tfoot>{preview.summary.map((row) => <tr key={row.label}>
            <th scope="row" colSpan={5}>{row.label}</th><td className="numeric">{amount(row.total)}</td>
            {row.values.map((value, index) => <td key={preview.periods[index]?.start ?? index} className="numeric">{amount(value)}</td>)}
          </tr>)}</tfoot>
        </table>
      </div>
    </>
  );
}
