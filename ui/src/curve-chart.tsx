import { displayDate } from './calendar-view';
import { curveRows, cutLabel, type PlottedSeries } from './curve-data';
import { amount } from './model';

const colors = ['#168ea2', '#ad561e', '#7662c3', '#2c8050', '#b8486e', '#4d65b8'];
const ticks = [0, 25, 50, 75, 100];
const left = 67;
const right = 970;
const top = 22;
const bottom = 280;

export function CurveChart({ series }: { series: PlottedSeries[] }) {
  const rows = curveRows(series);
  if (!rows.length) return null;
  const first = rows[0].time;
  const last = rows[rows.length - 1].time;
  let max = 100;
  let min = 0;
  for (const { points } of series) {
    for (const point of points) {
      const value = Number(point.percent);
      if (Number.isFinite(value)) {
        max = Math.max(max, value);
        min = Math.min(min, value);
      }
    }
  }
  const x = (time: number) => left + (right - left) * (time - first) / Math.max(1, last - first);
  const y = (value: number) => bottom - (bottom - top) * (value - min) / (max - min);
  const stride = Math.max(1, Math.ceil((rows.length - 1) / 6));
  const dateTicks = rows.filter((_, index) => index % stride === 0 && index < rows.length - stride / 2);
  const end = rows[rows.length - 1];
  return <figure className="curve-chart">
    <svg viewBox="0 0 1000 333" role="img" aria-label="Curva S del porcentaje acumulado por fecha de corte">
      <rect x={left} y={top} width={right - left} height={bottom - top} className="curve-chart-area" />
      {ticks.map(value => <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} className="curve-gridline" />
        <text x={left - 9} y={y(value) + 4} textAnchor="end">{value} %</text>
      </g>)}
      {[...dateTicks, end].map((point, index) => <g key={point.time}>
        <line x1={x(point.time)} x2={x(point.time)} y1={top} y2={bottom + 4} className="curve-gridline" />
        <text x={x(point.time)} y={bottom + 21} textAnchor={index === 0 ? 'start' : point === end ? 'end' : 'middle'}>
          {displayDate(point.date)}
        </text>
      </g>)}
      {series.map(({ id, name, points }, index) => {
        const color = colors[index % colors.length];
        const valid = points.filter(point => point.percent !== '' && Number.isFinite(Number(point.percent)));
        return <g key={id} stroke={color} fill={color}>
          <polyline points={valid.map(point => `${x(point.time)},${y(Number(point.percent))}`).join(' ')}
            fill="none" strokeWidth="2.6" strokeLinejoin="round" strokeDasharray={index > 0 ? `${4 + index * 2} 4` : undefined} />
          {valid.map(point => <circle key={point.time} cx={x(point.time)} cy={y(Number(point.percent))} r="3">
            <title>{name} · {displayDate(point.date)} · {point.percent} %</title>
          </circle>)}
        </g>;
      })}
      <text x={(left + right) / 2} y={bottom + 44} textAnchor="middle">Fecha de corte</text>
    </svg>
    <figcaption>{series.map(({ id, name, settings }, index) => <span key={id}>
      <span className="curve-swatch" style={{ backgroundColor: colors[index % colors.length] }} aria-hidden="true" />
      <strong>{name}</strong> · {cutLabel(settings)}
    </span>)}</figcaption>
  </figure>;
}

export function CurveTable({ unit, series }: { unit: string; series: PlottedSeries[] }) {
  const rows = curveRows(series);
  if (!rows.length) return null;
  return <div className="table-scroll schedule-output-grid" tabIndex={0} aria-label="Datos de la curva S">
    <table aria-label="Acumulados por fecha de corte">
      <thead>
        <tr><th scope="col" rowSpan={2}>Fecha de corte</th>
          {series.map(item => <th key={item.id} colSpan={2} scope="colgroup" className="curve-series-column">
            {item.name}<small>{cutLabel(item.settings)}</small>
          </th>)}
        </tr>
        <tr>{series.flatMap(item => [
          <th key={item.id + '-p'} scope="col" className="numeric">% acumulado</th>,
          <th key={item.id + '-a'} scope="col" className="numeric">Acumulado ({unit})</th>,
        ])}</tr>
      </thead>
      <tbody>{rows.map(({ date, start, time, points }) =>
        <tr key={time}><th scope="row">{displayDate(date)}{start ? ' · Inicio' : ''}</th>
          {series.flatMap((item, index) => {
            const point = points[index];
            return [
              <td key={item.id + '-p'} className="numeric">{point?.percent ? `${amount(point.percent, 2)} %` : '—'}</td>,
              <td key={item.id + '-a'} className="numeric">{point?.cumulative ? amount(point.cumulative, 2) : '—'}</td>,
            ];
          })}
        </tr>)}</tbody>
    </table>
  </div>;
}
