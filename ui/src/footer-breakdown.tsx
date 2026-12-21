import { useState } from 'react';
import type { OpenDialog } from './dialog';
import { createPortal } from 'react-dom';
import { amount, newId, type Budget, type BudgetTotals, type EditBudget, type Resource, type ProjectCatalogs } from './model';
import type { TitleCatalogService } from './title-catalog';
import { TitlePicker } from './title-picker';
import { ApuResourcePicker } from './apu-resource-picker';
import type { ApuResourceActionsContext } from './apu-resource-actions';
import { priceField, setResourcePrice } from './resource-fields';
import type { FooterBreakdownRow as Row, FooterLine } from './footer-model';
import { activeFooterLines, resolvedFooter } from './footer-data';
import { FooterLookup, type Lookup, type Choice } from './footer-lookup';

const columns = [['people', 'N° Pers.'], ['time', 'Tiempo'], ['participation', '% Part.'], ['quantity', 'Cantidad']] as const;

export function FooterBreakdown({ budget, line, subBudgetId, resourceActions, titles, totals, pending, closed, editBudget, open, close }: {
  budget: Budget; line: FooterLine; subBudgetId: string; resourceActions: ApuResourceActionsContext; titles: TitleCatalogService;
  totals?: BudgetTotals; pending: Set<string>; closed: boolean; editBudget: EditBudget; open: OpenDialog; close: () => void;
}) {
  const { resources } = resourceActions.data;
  const rows = line.breakdown?.rows ?? [];
  const [selectedId, select] = useState('');
  const [lookup, setLookup] = useState<Lookup | 'title' | 'resource'>();
  const closeLookup = () => setLookup(undefined);
  const selected = rows.find(r => r.id === selectedId) ?? rows[0];
  const index = rows.indexOf(selected);
  const result = totals?.footer_lines?.find(item => item.id === line.id);
  const details = new Map(result?.details?.map(item => [item.id, item]));
  const isGG = line.variable.trim().toUpperCase() === 'GG';
  const groups = isGG ? groupTotals(rows, details) : undefined;
  const incidence = isGG && result && !result.pending && totals && !totals.footer_error
    ? overheadRate(result.amount, totals.direct_cost) : undefined;
  const byResource = new Map(resources.map(r => [r.id, r]));
  const byAnalysis = new Map(budget.analyses.map(a => [a.id, a]));
  const replace = lookup === 'price' && selected?.kind === 'resource' ? selected : undefined;

  function update(mutator: (rows: Row[]) => void, resource?: Resource, catalogs?: ProjectCatalogs) {
    if (closed) return;
    editBudget(current => {
      current.footer = resolvedFooter(current);
      const target = activeFooterLines(current.footer, subBudgetId).find(item => item.id === line.id);
      if (!target) return;
      target.breakdown ??= { rows: [] };
      mutator(target.breakdown.rows);
    }, resource, catalogs);
  }

  function insert(entry: Choice, resource?: Resource, catalogs?: ProjectCatalogs) {
    const row = { ...entry, id: newId(), people: '', time: '', participation: '', quantity: '', price: '' };
    update(list => {
      if (!isGG || row.kind === 'title' || !selected) return void list.push(row);
      const nextTitle = list.findIndex((item, i) => i > index && item.kind === 'title');
      list.splice(nextTitle < 0 ? list.length : nextTitle, 0, row);
    }, resource, catalogs);
    select(row.id);
    closeLookup();
  }

  function editPrice(id?: string | null) {
    const resource = id && byResource.get(id);
    if (!resource || closed) return;
    const current = budget.prices.find(price => price.resource_id === id);
    open({
      title: 'Precio del insumo',
      description: resource.name + ' · Se actualizará en todos los usos de esta revisión.',
      fields: [priceField(budget.currency, current?.amount, budget.direct_administration)],
      apply: values => editBudget(target => setResourcePrice(target, resource.id, values.amount)),
    });
  }

  function change(id: string, patch: Partial<Row>) {
    update(list => {
      const row = list.find(r => r.id === id);
      if (row) Object.assign(row, patch);
    });
  }

  function move(delta: number) {
    if (!rows[index + delta]) return;
    select(selected.id);
    update(list => { list.splice(index + delta, 0, ...list.splice(index, 1)); });
  }

  function edit(row: Row) {
    if (closed) return;
    const manual = !row.resource_id && !row.analysis_id;
    open({ title: 'Editar datos', fields: [
      { name: 'description', label: 'Descripción', value: row.description, required: true },
      ...(row.kind === 'title' ? [] : [
        ...columns.map(([name, label]) => ({ name, label, value: row[name], decimals: 6, required: false })),
        ...(manual ? [{ name: 'price', label: 'Precio', value: row.price, decimals: 2, required: false }] : []),
      ]),
    ], apply: values => change(row.id, values) });
  }

  return <section className="footer-breakdown" aria-label="Detalle del desagregado"
    onKeyDown={event => {
      if (lookup && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        event.stopPropagation();
      }
    }}>
    <aside className="insertion-bar" aria-label="Acciones del desagregado">
      <button disabled={closed} onClick={() => setLookup('title')}>Insertar Título</button>
      <button disabled={closed} onClick={() => setLookup('resource')}>Insertar Insumo</button>
      <button disabled={closed} onClick={() => setLookup('price')}>Buscar Precio</button>
      <button disabled={closed || !selected?.resource_id || !byResource.has(selected.resource_id)}
        onClick={() => editPrice(selected?.resource_id)}>Editar precio</button>
      <div className="tool-separator" />
      <button disabled={closed || !selected} onClick={() => {
        select(rows[index + 1]?.id ?? rows[index - 1]?.id ?? '');
        update(list => { list.splice(index, 1); });
      }}>Quitar de la lista</button>
      <button disabled={closed} onClick={() => setLookup('analysis')}>Vinc. c/Análisis</button>
      <div className="tool-separator" />
      <button disabled={closed || !selected} onClick={() => edit(selected)}>Editar Datos</button>
      <button disabled={closed || index < 1} onClick={() => move(-1)}>Subir</button>
      <button disabled={closed || !rows[index + 1]} onClick={() => move(1)}>Bajar</button>
    </aside>
    <div className="footer-detail-body">
      <div className="table-scroll">
        <table aria-label="Detalle del desagregado">
          <thead><tr><th>Código</th><th>Descripción</th><th>Unid.</th>
            {columns.map(([key, title]) => <th key={key} className="numeric">{title}</th>)}
            <th className="numeric">Precio</th><th className="numeric">Parcial</th></tr></thead>
          <tbody>{rows.map(row => {
            const calculated = details.get(row.id);
            const derived = Boolean(row.people && row.time && row.participation);
            const linked = Boolean(row.resource_id || row.analysis_id);
            const source = row.resource_id ? byResource.get(row.resource_id) : row.analysis_id ? byAnalysis.get(row.analysis_id) : undefined;
            const code = source && 'own_code' in source ? source.own_code || source.code : source?.code;
            const missing = linked && !source;
            return <tr key={row.id} className={(selected === row ? 'selected ' : '') + 'footer-' + row.kind}
              onFocus={() => select(row.id)} onClick={() => select(row.id)}>
              <td className="code">{code || row.code || '—'}</td>
              <td colSpan={row.kind === 'title' ? (groups ? 7 : 8) : 1} title={missing ? 'Vínculo ausente en esta revisión' : source?.name}
                className={missing ? 'error-text' : ''} onDoubleClick={() => edit(row)}>
                {missing && '⚠ '}{row.description || source?.name || '—'}</td>
              {row.kind === 'title' && groups && <td className="numeric">{groups.get(row.id)}</td>}
              {row.kind !== 'title' && <>
                <td>{source?.unit ?? row.unit}</td>
                {columns.map(([field, label]) => <td className="numeric" key={field}>
                  {derived && field === 'quantity' ? calculated?.quantity ?? '…' :
                    <input aria-label={label} inputMode="decimal" disabled={closed} value={row[field]}
                      onChange={e => change(row.id, { [field]: e.target.value })} />}
                </td>)}
                <td className="numeric" onDoubleClick={() => editPrice(row.resource_id)}
                  title={row.resource_id && !closed ? 'Doble clic para editar el precio del presupuesto' : undefined}>
                  {linked ? (calculated?.price ? amount(calculated.price) : '???') :
                  <input aria-label="Precio" disabled={closed} inputMode="decimal" value={row.price}
                    onChange={e => change(row.id, { price: e.target.value })} />}</td>
                <td className="numeric">{calculated?.partial ? amount(calculated.partial) : '???'}</td>
              </>}
            </tr>;
          })}</tbody>
        </table>
        {!rows.length && <p className="empty compact">Inserta un título, un insumo o un análisis del presupuesto.</p>}
      </div>
      <footer className="footer-detail-total">
        <span>{line.description} · {line.variable}</span>
        {incidence && <strong>{incidence} % del costo directo</strong>}
        <strong>Total ({budget.currency})　{result?.pending ? '???' : amount(result?.amount)}</strong>
        <button onClick={close}>Cerrar detalle</button>
      </footer>
    </div>
    {!closed && lookup === 'title' && createPortal(<TitlePicker catalog={titles} subtitle={false}
      open={open} close={closeLookup} accept={(description, entry) => insert({ kind: 'title', code: entry.code, description, unit: '' })}
      write={() => open({ title: 'Insertar título', fields: [{ name: 'name', label: 'Descripción', required: true }],
        apply: ({ name }) => insert({ kind: 'title', code: '', description: name, unit: '' }) })} />, document.body)}
    {!closed && lookup === 'resource' && createPortal(<ApuResourcePicker budget={budget} subId={subBudgetId}
      resources={resources} actions={resourceActions} open={open} close={closeLookup}
      insert={(resource, register, catalogs) => insert({ kind: 'resource', code: resource.code,
        description: resource.name, unit: resource.unit, resource_id: resource.id }, register ? resource : undefined, catalogs)}
    />, document.body)}
    {!closed && (lookup === 'analysis' || lookup === 'price') && <FooterLookup mode={lookup} budget={budget}
      resources={resources} totals={totals} pending={pending} replace={replace?.description} cancel={closeLookup} accept={entry => {
        if (!replace) return insert(entry);
        change(replace.id, { ...entry, price: '', analysis_id: undefined });
        closeLookup();
      }} />}
  </section>;
}

// El motor entrega importes no negativos con dos decimales. Evitar errores de coma flotante.
function centsOf(value: string) {
  return BigInt(value.replace('.', ''));
}

function twoDecimals(value: bigint) {
  const digits = value.toString().padStart(3, '0');
  return digits.slice(0, -2) + '.' + digits.slice(-2);
}

function overheadRate(overhead: string, directCost: string) {
  const direct = centsOf(directCost);
  if (!direct) return undefined;
  return twoDecimals((centsOf(overhead) * 10000n + direct / 2n) / direct);
}

// Los títulos delimitan secciones visuales. Solo se suman parciales ya redondeados por el motor.
function groupTotals(rows: Row[], details: Map<string, { partial: string | null }>) {
  const sums = new Map<string, string>();
  let cents = 0n;
  let pending = false;
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index];
    if (row.kind === 'title') {
      sums.set(row.id, pending ? '???' : amount(twoDecimals(cents)));
      cents = 0n;
      pending = false;
    } else {
      const value = details.get(row.id)?.partial;
      if (value == null) pending = true;
      else cents += centsOf(value);
    }
  }
  return sums;
}
