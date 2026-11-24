import type { Field, OpenDialog } from './dialog';
import { InlineDecimal } from './inline-decimal';
import { amount, newId, type BudgetNode, type Measurement, type NodeTotals } from './model';

const dimensions = [
  { field: 'count', label: 'Cantidad' },
  { field: 'length', label: 'Largo' },
  { field: 'width', label: 'Ancho' },
  { field: 'height', label: 'Alto' },
  { field: 'weight_per_meter', label: 'Peso por metro' },
] as const;
type Dimension = typeof dimensions[number]['field'];

export function MeasurementEditor({ node, total, editable, open, change }: {
  node: BudgetNode;
  total?: NodeTotals;
  editable: boolean;
  open: OpenDialog;
  change: (edit: (item: BudgetNode) => void) => void;
}) {
  function editor(kind: Measurement['kind'], current?: Measurement) {
    const fields: Field[] = [
      { name: 'name', label: 'Descripción', value: current?.name },
      { name: 'count', label: 'Cantidad de elementos', value: current?.count ?? '1', decimals: 6 },
      { name: 'length', label: 'Longitud', value: current?.length ?? '0', decimals: 6 },
    ];
    if (kind === 'steel') fields.push({
      name: 'weight_per_meter', label: 'Peso por metro (kg/m)', value: current?.weight_per_meter, decimals: 6,
    });
    else fields.push(
      { name: 'width', label: 'Ancho', value: current?.width, decimals: 6, required: false },
      { name: 'height', label: 'Alto', value: current?.height, decimals: 6, required: false },
    );
    open({
      title: current ? 'Editar detalle de metrado' : kind === 'steel' ? 'Agregar detalle de acero' : 'Agregar detalle normal',
      fields,
      apply({ name, count, length, width, height, weight_per_meter }) {
        const measurement: Measurement = { id: current?.id ?? newId(), name, kind, count, length,
          width: width || null, height: height || null, weight_per_meter: weight_per_meter || null };
        change((item) => {
          const row = item.measurements.find((entry) => entry.id === measurement.id);
          if (row) Object.assign(row, measurement);
          else item.measurements.push(measurement);
        });
      },
    });
  }

  function directEditor() {
    open({
      title: 'Metrado directo',
      fields: [{ name: 'quantity', label: `Cantidad (${node.unit})`, value: node.quantity, decimals: 6, required: false }],
      apply: ({ quantity }) => change((item) => { item.quantity = quantity; }),
    });
  }

  function remove(measurement: Measurement) {
    open({
      title: 'Quitar detalle', description: measurement.name, action: 'Quitar', danger: true,
      apply: () => change((item) => { item.measurements = item.measurements.filter((entry) => entry.id !== measurement.id); }),
    });
  }

  function updateDimension(id: string, field: Dimension, value: string) {
    change((item) => {
      const target = item.measurements.find((entry) => entry.id === id);
      if (!target) return;
      if (field === 'width' || field === 'height') target[field] = value || null;
      else target[field] = value;
    });
  }

  function dimensionCell(measurement: Measurement, field: Dimension, label: string) {
    const shape = field === 'width' || field === 'height';
    if ((shape && measurement.kind === 'steel') || (field === 'weight_per_meter' && measurement.kind === 'normal')) return '—';
    return <InlineDecimal value={measurement[field] ?? ''} label={`${label} de ${measurement.name}`}
      onCommit={editable ? (value) => updateDimension(measurement.id, field, value) : undefined}
      allowEmpty={shape} emptyLabel="—" format={(value) => amount(value, 0)} />;
  }

  return (
    <div className="detail-content">
      <div className="view-tools">
        <button disabled={!editable || Boolean(node.measurements.length)} onClick={directEditor}>Editar metrado directo</button>
        <button disabled={!editable} onClick={() => editor('normal')}>Agregar detalle normal</button>
        <button disabled={!editable} onClick={() => editor('steel')}>Agregar detalle de acero</button>
      </div>
      {!node.measurements.length ? <p className="empty compact">Esta partida usa el metrado directo.</p> : (
        <div className="table-scroll">
          <table aria-label="Planilla de metrados">
            <thead><tr><th>Descripción</th><th>Tipo</th><th className="numeric">Cantidad</th><th className="numeric">Largo</th><th className="numeric">Ancho</th><th className="numeric">Alto</th><th className="numeric">kg/m</th><th>Acciones</th></tr></thead>
            <tbody>{node.measurements.map((item) => <tr key={item.id}>
              <td>{item.name}</td><td>{item.kind === 'steel' ? 'Acero' : 'Normal'}</td>
              {dimensions.map(({ field, label }) => <td className="numeric" key={field}>{dimensionCell(item, field, label)}</td>)}
              <td className="table-actions">{editable && <><button onClick={() => editor(item.kind, item)}>Editar</button>
                <button onClick={() => remove(item)}>Quitar</button></>}</td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="detail-total">Metrado total <strong>
        {!node.measurements.length && node.quantity === '' ? '???' : amount(total?.quantity, 0)} {node.unit}
      </strong></div>
    </div>
  );
}
