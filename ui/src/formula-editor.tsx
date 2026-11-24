import type { OpenDialog } from './dialog';
import type { Budget, Resource } from './model';
import type { FormulaDefinition } from './planning-api';

type EditFormula = (edit: (definition: FormulaDefinition) => void) => void;

function splitIndices(value: string): string[] {
  return [...new Set(value.split(/[,\s;]+/).filter(Boolean))];
}

export function FormulaEditor({ definition, budget, resources, edit, open, disabled }: {
  definition: FormulaDefinition;
  budget: Budget;
  resources: Resource[];
  edit: EditFormula;
  open: OpenDialog;
  disabled: boolean;
}) {
  const indexIds = [...new Set(resources.map((item) => item.unified_index?.trim()).filter((index): index is string => Boolean(index)))].sort();

  function groupEditor(index?: number) {
    const group = index === undefined ? undefined : definition.groups[index];
    open({
      title: group ? 'Editar agrupamiento' : 'Agregar agrupamiento',
      fields: [
        { name: 'representative', label: 'Índice representante', value: group?.representative },
        { name: 'members', label: 'Índices agrupados, separados por comas', value: group?.members.join(', ') },
      ],
      apply({ representative, members }) {
        const grouped = splitIndices(members).filter((member) => member !== representative);
        if (!grouped.length) return 'Agrega un índice distinto del representante.';
        if (definition.groups.some((entry, position) => position !== index && entry.representative === representative)) {
          return 'Ya existe un agrupamiento con ese representante.';
        }
        edit((current) => {
          const value = { representative, members: grouped };
          if (index === undefined) current.groups.push(value);
          else current.groups[index] = value;
        });
      },
    });
  }

  function monomialEditor(index?: number) {
    const monomial = index === undefined ? undefined : definition.monomials[index];
    open({
      title: monomial ? 'Editar monomio' : 'Agregar monomio',
      fields: [
        { name: 'symbol', label: 'Símbolo', value: monomial?.symbol },
        { name: 'indices', label: 'Índices, separados por comas', value: monomial?.indices.join(', ') },
      ],
      apply({ symbol, indices }) {
        const values = splitIndices(indices);
        if (!values.length) return 'Agrega al menos un índice.';
        if (definition.monomials.some((entry, position) => position !== index && entry.symbol === symbol)) {
          return 'Ya existe un monomio con ese símbolo.';
        }
        edit((current) => {
          const value = { symbol, indices: values };
          if (index === undefined) current.monomials.push(value);
          else current.monomials[index] = value;
        });
      },
    });
  }

  return (
    <div className="formula-editor">
      <div className="formula-fields">
        <label>Nombre <input value={definition.name} disabled={disabled} maxLength={140}
          onChange={(event) => { const value = event.target.value; edit((current) => { current.name = value; }); }} /></label>
        <label>Índice para gastos generales y utilidad
          <input list="unified-indices" value={definition.overhead_profit_index ?? ''} maxLength={20} disabled={disabled}
            onChange={(event) => { const value = event.target.value; edit((current) => { current.overhead_profit_index = value || null; }); }} />
        </label>
        <datalist id="unified-indices">{indexIds.map((index) => <option value={index} key={index} />)}</datalist>
      </div>
      <fieldset className="formula-subs" disabled={disabled}>
        <legend>Subpresupuestos aplicables</legend>
        {budget.sub_budgets.map((sub) => (
          <label key={sub.id}><input type="checkbox" checked={definition.sub_budget_ids.includes(sub.id)} onChange={(event) => {
            const checked = event.target.checked;
            edit((current) => {
              if (checked) current.sub_budget_ids.push(sub.id);
              else current.sub_budget_ids = current.sub_budget_ids.filter((id) => id !== sub.id);
            });
          }} /> {sub.name}</label>
        ))}
      </fieldset>
      <div className="formula-lists">
        <section aria-label="Agrupamiento de índices">
          <div className="subsection-title"><h3>Agrupamiento</h3><button disabled={disabled} onClick={() => groupEditor()}>Agregar grupo</button></div>
          <div className="table-scroll"><table aria-label="Grupos de índices">
            <thead><tr><th>Representante</th><th>Índices</th><th>Acciones</th></tr></thead>
            <tbody>{definition.groups.map((group, index) => <tr key={group.representative}>
              <td className="code">{group.representative}</td><td>{group.members.join(', ')}</td>
              <td className="table-actions"><button disabled={disabled} onClick={() => groupEditor(index)}>Editar</button>
                <button disabled={disabled} onClick={() => edit((current) => current.groups.splice(index, 1))}>Quitar</button></td>
            </tr>)}</tbody>
          </table></div>
        </section>
        <section aria-label="Conformación de monomios">
          <div className="subsection-title"><h3>Monomios</h3><button disabled={disabled} onClick={() => monomialEditor()}>Agregar monomio</button></div>
          <div className="table-scroll"><table aria-label="Monomios definidos">
            <thead><tr><th>Símbolo</th><th>Índices</th><th>Acciones</th></tr></thead>
            <tbody>{definition.monomials.map((monomial, index) => <tr key={monomial.symbol}>
              <td className="code">{monomial.symbol}</td><td>{monomial.indices.join(', ')}</td>
              <td className="table-actions"><button disabled={disabled} onClick={() => monomialEditor(index)}>Editar</button>
                <button disabled={disabled} onClick={() => edit((current) => current.monomials.splice(index, 1))}>Quitar</button></td>
            </tr>)}</tbody>
          </table></div>
        </section>
      </div>
    </div>
  );
}
