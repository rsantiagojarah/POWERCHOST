import { useState } from 'react';
import type { OpenDialog } from './dialog';
import { GroupTable, MonomialTable, symbolError } from './formula-results';
import type { FormulaDefinition, FormulaResult } from './planning-api';
import './styles/formula-tables.css';

type EditFormula = (apply: (definition: FormulaDefinition) => void) => void;
type Rows = FormulaDefinition['monomials'];

interface Props {
  definition?: FormulaDefinition;
  result?: FormulaResult;
  edit: EditFormula;
  open: OpenDialog;
  disabled: boolean;
  names: Record<string, string>;
  currency: string;
}

function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

export function FormulaEditor(props: Props) {
  const scope = [props.definition?.sub_budget_ids, props.definition?.overhead_profit_index];
  return <FormulaTables key={JSON.stringify(scope)} {...props} />;
}

function FormulaTables({ definition, result, edit, open, disabled, names, currency }: Props) {
  const [indices, setIndices] = useState<string[]>([]);
  const [origin, setOrigin] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  // La versión anterior admitía espacios en los códigos. Rust los recorta al calcular.
  const groups = (definition?.groups ?? []).map((group) => ({
    representative: group.representative.trim(), members: group.members.map((id) => id.trim()),
  }));
  const members = new Map(groups.map((group) => [group.representative, group.members]));
  const roots = result?.grouped.map((row) => row.index) ?? [];
  const active = indices.filter((id) => roots.includes(id));
  const destination = active.length === 1 && indices.length === 1 ? active[0] : undefined;
  const canSplit = groups.some((group) => [group.representative, ...group.members].some((id) => indices.includes(id)));
  const rows: Rows = result?.monomials ?? definition?.monomials ?? [];
  const chosen = selected.flatMap((id) => rows.filter((row) => row.indices[0] === id));
  const position = chosen.length === 1 ? rows.indexOf(chosen[0]) : -1;
  const locked = disabled || !definition || !result;
  const structured = Boolean(groups.length || definition?.monomials.length);

  function changeGroups(apply: (current: FormulaDefinition) => void) {
    setOrigin(undefined);
    setIndices([]);
    setSelected([]);
    edit((current) => {
      current.groups = groups;
      current.monomials = current.monomials.map((row) => ({
        symbol: row.symbol.trim(), indices: row.indices.map((id) => id.trim()),
      }));
      apply(current);
    });
  }

  function group(ids: string[]) {
    const representative = ids[0];
    const children = ids.flatMap((id) => [id, ...(members.get(id) ?? [])]).filter((id) => id !== representative);
    changeGroups((current) => {
      current.groups = current.groups.filter((entry) => !ids.includes(entry.representative));
      current.groups.push({ representative, members: children });
      current.monomials = current.monomials.map((row) => ({
        ...row, indices: row.indices.filter((id) => !children.includes(id)),
      })).filter((row) => row.indices.length);
    });
  }

  function split() {
    changeGroups((current) => {
      for (const group of current.groups) {
        const release = indices.includes(group.representative) ? group.members : group.members.filter((id) => indices.includes(id));
        group.members = group.members.filter((id) => !release.includes(id));
        if (current.monomials.length) {
          for (const id of release) current.monomials.push({ indices: [id], symbol: '' });
        }
      }
      current.groups = current.groups.filter((group) => group.members.length);
    });
  }

  function reset() {
    open({
      title: 'Borrar estructura', action: 'Borrar', danger: true,
      description: 'Se quitarán los agrupamientos, el orden y los símbolos de esta fórmula. Se conservarán los subpresupuestos y los insumos.',
      apply() { changeGroups((current) => { current.groups = []; current.monomials = []; }); },
    });
  }

  function setRows(next: Rows, selection: string[]) {
    setSelected(selection);
    edit((current) => {
      current.monomials = next.map(({ symbol, indices }) => ({ symbol, indices: [...indices] }));
    });
  }

  function move(step: number) {
    const next = [...rows];
    const target = position + step;
    [next[position], next[target]] = [next[target], next[position]];
    setRows(next, [rows[position].indices[0]]);
  }

  function editSymbol() {
    open({
      title: 'Editar monomio',
      description: 'IU ' + chosen[0].indices.join(', '),
      fields: [{ name: 'symbol', label: 'Símbolo', value: chosen[0].symbol, required: false }],
      apply({ symbol }) {
        const problem = symbolError(symbol, rows.filter((row) => row !== chosen[0]));
        if (problem) return problem;
        rename(position, symbol);
      },
    });
  }

  function rename(i: number, symbol: string) {
    const next = [...rows];
    next[i] = { ...rows[i], symbol };
    setRows(next, selected);
  }

  function combine() {
    const first = chosen[0];
    const next = rows.filter((row) => row === first || !chosen.includes(row));
    next[next.indexOf(first)] = { symbol: first.symbol, indices: chosen.flatMap((row) => row.indices) };
    setRows(next, [first.indices[0]]);
  }

  function separate() {
    const next = rows.flatMap((row) => chosen.includes(row)
      ? row.indices.map((id, index) => ({ indices: [id], symbol: index === 0 ? row.symbol : '' }))
      : [row]);
    setRows(next, []);
  }

  return <>
    <section className="panel formula-block fp-grid" aria-labelledby="formula-groups">
      <header className="panel-title">
        <h3 id="formula-groups">2. Agrupamiento preliminar</h3>
        <div className="fp-tools">
          <button disabled={locked || active.length < 2 || active.length !== indices.length} onClick={() => group(active)}
            title="Usa Ctrl+clic para marcar varios IU principales. El primero acumula los demás y sus hijos.">Agrupar</button>
          <button disabled={locked || (!destination && !origin)} aria-pressed={Boolean(origin)}
            title={origin ? 'Cancelar el origen marcado' : 'Marca el IU de origen y luego selecciona el destino'}
            onClick={() => { setOrigin(origin ? undefined : destination); setIndices([]); }}>Tomar valor de</button>
          <button disabled={locked || !origin || !destination || destination === origin}
            title={origin ? 'Sumar el IU ' + origin + ' al IU seleccionado' : 'Primero marca el IU de origen'}
            onClick={() => { if (origin && destination) group([destination, origin]); }}>Sumar valor a</button>
          <button disabled={locked || !canSplit} onClick={split}
            title="Marca un hijo para separarlo o un representante para liberar todos sus hijos">Desagrupar</button>
          <button disabled={disabled || !structured} onClick={reset}>Borrar estructura</button>
        </div>
      </header>
      <GroupTable result={result} members={members} selection={indices} disabled={locked} origin={origin}
        select={(id) => setIndices([id])} toggle={(id) => setIndices(toggle(indices, id))} names={names} currency={currency} />
    </section>
    <section className="panel formula-block fp-grid" aria-labelledby="formula-monomials">
      <header className="panel-title">
        <h3 id="formula-monomials">3. Conformación de monomios</h3>
        <div className="fp-tools">
          <button disabled={locked || position <= 0} onClick={() => move(-1)}>Subir</button>
          <button disabled={locked || position < 0 || position === rows.length - 1} onClick={() => move(1)}>Bajar</button>
          <button disabled={locked || chosen.length < 2} onClick={combine}
            title="Marca varios monomios con Ctrl+clic. Se conservará el símbolo del primero.">Agrupar</button>
          <button disabled={locked || position < 0} onClick={editSymbol}>Editar símbolo</button>
          <button disabled={locked || !chosen.some((row) => row.indices.length > 1)} onClick={separate}
            title="El primer IU conservará el símbolo y los demás quedarán sin definir">Separar</button>
        </div>
      </header>
      <MonomialTable result={result} rows={rows} disabled={disabled || !definition} names={names} currency={currency}
        selection={selected} toggle={(id) => setSelected(toggle(selected, id))} select={(id) => setSelected([id])} rename={rename} />
    </section>
  </>;
}
