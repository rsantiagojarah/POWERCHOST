import { Fragment, useState, type MouseEvent } from 'react';
import { amount } from './model';
import type { FormulaDefinition, FormulaResult } from './planning-api';

type Rows = FormulaDefinition['monomials'];

interface TableProps {
  result?: FormulaResult;
  disabled: boolean;
  names: Record<string, string>;
  currency: string;
  selection: string[];
  toggle: (id: string) => void;
  select: (id: string) => void;
}

function pick(event: MouseEvent<HTMLTableRowElement>, id: string, props: TableProps) {
  if (props.disabled || !props.result || (event.target as HTMLElement).closest('input')) return;
  if (event.ctrlKey || event.metaKey) props.toggle(id);
  else props.select(id);
}

const decimals = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
function percent(value?: string) {
  return value === undefined ? '—' : decimals.format(Number(value)) + '%';
}

function indexName(names: Record<string, string>, id: string) {
  return Object.hasOwn(names, id) ? names[id] : 'Sin descripción';
}

export function GroupTable(props: TableProps & { members: Map<string, string[]>; origin?: string }) {
  const { result, disabled, names, currency, selection, toggle, members, origin } = props;
  const raw = new Map(result?.raw.map((row) => [row.index, row]));
  const roots = result?.grouped ?? [...members.keys()].map((index) => ({ index, amount: undefined, percent: undefined }));
  return (
    <div className="table-scroll" tabIndex={0}>
      <table aria-label="Grupos de índices">
        <thead><tr><th>IU</th><th>Descripción</th>
          <th className="numeric">Importe propio ({currency})</th><th className="numeric">Incidencia propia</th>
          <th className="numeric">Acumulado</th></tr></thead>
        <tbody>
          {roots.flatMap((root) => [root.index, ...(members.get(root.index) ?? [])].map((id, offset) => {
            const entry = raw.get(id);
            const checked = selection.includes(id);
            return <tr key={id} className={checked ? 'selected' : offset ? 'fp-child' : ''}
              onClick={(event) => pick(event, id, props)}>
              <td className="code"><div className="fp-pick">
                {offset > 0 && <span className="fp-branch" aria-hidden="true">└</span>}
                <input type="checkbox" aria-label={'Seleccionar IU ' + id} disabled={disabled}
                  checked={checked} onChange={() => toggle(id)} />
                {id}
                {id === origin && <span role="img" aria-label={'Origen IU ' + id} className="fp-origin">➜</span>}
              </div></td>
              <td className="fp-name">{indexName(names, id)}</td>
              <td className="numeric">{amount(entry?.amount)}</td>
              <td className="numeric">{percent(entry?.percent)}</td>
              <td className="numeric">{!offset && <strong>{percent(root.percent)}</strong>}</td>
            </tr>;
          }))}
          {!roots.length && <tr><td colSpan={5} className="fp-empty">Sin incidencias para mostrar.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function symbolError(value: string, others: Rows) {
  if (!value) return '';
  if (/[\s\p{Cc}+\-*/=()×÷]/u.test(value)) return 'Usa un símbolo sin espacios ni operadores aritméticos.';
  if (others.some((row) => row.symbol.trim().toLowerCase() === value.toLowerCase())) return 'El símbolo ya está asignado.';
  return '';
}

function SymbolCell({ rows, position, disabled, rename }: {
  rows: Rows; position: number; disabled: boolean; rename: (position: number, symbol: string) => void;
}) {
  const { symbol, indices } = rows[position];
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState('');

  function start() {
    if (disabled || draft !== undefined) return;
    setError('');
    setDraft(symbol);
  }
  function commit() {
    setDraft(undefined);
    if (disabled || draft === undefined || draft.trim() === symbol) return;
    const value = draft.trim();
    const problem = symbolError(value, rows.filter((_, i) => i !== position));
    if (problem) setError(problem);
    else rename(position, value);
  }

  return <td rowSpan={indices.length} className="fp-symbol" onDoubleClick={start}
    title={disabled ? undefined : 'Doble clic o Intro para editar el símbolo'}>
    {draft === undefined
      ? <button type="button" disabled={disabled} className="text-button"
        onClick={(event) => { if (event.detail === 0) start(); }}>{symbol || '???'}</button>
      : <input autoFocus aria-label={'Símbolo del monomio ' + (position + 1)} disabled={disabled} value={draft}
        onFocus={(event) => event.target.select()} onChange={(event) => setDraft(event.target.value)}
        onBlur={commit} onKeyDown={(event) => {
          if (event.key === 'Escape') { event.preventDefault(); setDraft(undefined); }
          if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
        }} />}
    {error && <div role="alert" className="error-text">{error}</div>}
  </td>;
}

export function MonomialTable(props: TableProps & { rows: Rows; rename: (position: number, symbol: string) => void }) {
  const { result, disabled, names, currency, selection, toggle, rows, rename } = props;
  return (
    <div className="table-scroll" tabIndex={0}>
      <table aria-label="Monomios definidos">
        <thead><tr><th>N.º</th><th>Símbolo</th>
          <th className="numeric">Importe ({currency})</th><th className="numeric">Incidencia</th>
          <th className="numeric">Factor</th><th className="numeric">Porcentaje</th><th>IU</th><th>Descripción</th></tr></thead>
        <tbody>
          {rows.map(({ indices }, i) => {
            const data = result?.monomials[i];
            const checked = selection.includes(indices[0]);
            return <Fragment key={JSON.stringify(indices)}>
              {indices.map((id, j) => <tr key={id} className={checked ? 'selected' : ''}
                onClick={(event) => pick(event, indices[0], props)}>
                {j === 0 && <>
                  <td rowSpan={indices.length}><div className="fp-pick">
                    <input type="checkbox" aria-label={'Seleccionar monomio ' + (i + 1)} disabled={disabled || !result}
                      checked={checked} onChange={() => toggle(id)} />
                    {i + 1}
                  </div></td>
                  <SymbolCell position={i} rows={rows} rename={rename} disabled={disabled} />
                  <td className="numeric" rowSpan={indices.length}>{amount(data?.amount)}</td>
                  <td className="numeric" rowSpan={indices.length}>{percent(data?.percent)}</td>
                  <td className="numeric" rowSpan={indices.length}><strong>{data?.coefficient ?? '—'}</strong></td>
                </>}
                <td className="numeric">{data ? data.shares[j] + '%' : '—'}</td>
                <td className="code">{id}</td><td className="fp-name">{indexName(names, id)}</td>
              </tr>)}
            </Fragment>;
          })}
          {!rows.length && <tr><td colSpan={8} className="fp-empty">Sin monomios para mostrar.</td></tr>}
        </tbody>
        {result && rows.length > 0 && <tfoot><tr>
          <th colSpan={4} scope="row">Suma de coeficientes</th>
          <td className="numeric">{result.total_coefficient}</td>
          <td colSpan={3} className="fp-name">Doble clic en el símbolo para editarlo.</td>
        </tr></tfoot>}
      </table>
    </div>
  );
}
