import assert from 'node:assert/strict';
import test from 'node:test';
import { builtInPresentations, curvePoints, curveRows, curveWorkbook, cutKey, cutLabel } from '../ui/src/curve-data.ts';

const report = {
  title: 'Curva S valorizada', columns: [], rows: [], unit: 'PEN',
  periods: [
    { start: '2026-01-01', finish: '2026-01-30', days: 30 },
    { start: '2026-01-31', finish: '2026-03-01', days: 30 },
    { start: '2026-03-02', finish: '2026-03-11', days: 10 },
  ],
  cumulative: ['15155.45', '30917.12', '32129.56'],
  percent: ['47.17', '96.23', '100'],
};
const monthly = { mode: 'month', period_days: 30, fixed_day: 20, second_day: 15, weekday: 6,
  cut_dates: [], ignore_cuts: false, labor: true, material: true, equipment: true, format_bars: true };

test('agrega cero al inicio del cronograma y usa datos acumulados de cada corte', () => {
  const points = curvePoints(report);
  assert.deepEqual(points.map(({date, start, percent, cumulative}) => [date, start, percent, cumulative]), [
    ['2026-01-01', true, '0', '0'],
    ['2026-01-30', false, '47.17', '15155.45'],
    ['2026-03-01', false, '96.23', '30917.12'],
    ['2026-03-11', false, '100', '32129.56'],
  ]);
});

test('el inicio y el fin de una obra de un día son dos puntos en orden cronológico', () => {
  const points = curvePoints({ ...report, periods: [{ ...report.periods[0], finish: '2026-01-01', days: 1 }],
    cumulative: ['123'], percent: ['100'] });
  assert.equal(points.length, 2);
  assert.equal(points[0].date, points[1].date);
  assert.ok(points[0].time < points[1].time);
});

test('un cronograma vacío carece de puntos y una base cero conserva su porcentaje', () => {
  assert.deepEqual(curvePoints({ ...report, periods: [] }), []);
  const points = curvePoints({ ...report, percent: ['0', '0', '0'], cumulative: ['0', '0', '0'] });
  assert.equal(points.at(-1)?.percent, '0');
});

test('la comparación une fechas de corte y conserva los vacíos en el archivo de Excel', () => {
  const [, presentation] = builtInPresentations('money', monthly);
  const programada = { ...presentation.series[0], points: curvePoints(report) };
  const finMes = { id: 'mensual', name: 'Mensual', settings: monthly, points: curvePoints({
    ...report, periods: [{ start: '2026-01-01', finish: '2026-01-31', days: 31 }],
    cumulative: ['20000'], percent: ['62.25'],
  }) };
  const dated = curveRows([programada, finMes]);
  const excel = curveWorkbook(report, presentation, [programada, finMes]);
  assert.deepEqual(dated.map(row => row.date), ['2026-01-01', '2026-01-30', '2026-01-31', '2026-03-01', '2026-03-11']);
  assert.equal(excel.curveSeriesCount, 2);
  assert.deepEqual(excel.rows.slice(0, 3).map(row => row.cells), [
    ['2026-01-01', '0', '0', '0', '0'],
    ['2026-01-30', '47.17', '', '15155.45', ''],
    ['2026-01-31', '', '62.25', '', '20000'],
  ]);
  assert.equal(cutLabel(presentation.settings), 'Cada 30 días');
  assert.equal(cutLabel(monthly), 'Fin de mes');
  assert.notEqual(cutKey(monthly), cutKey(presentation.settings));
  assert.equal(cutKey(monthly), cutKey(Object.fromEntries(Object.entries(monthly).reverse())));
});

test('selecciona el corte mensual sin reemplazar el teórico de 30 días y distingue HH de moneda', () => {
  const money = builtInPresentations('money', monthly);
  const hh = builtInPresentations('HH', monthly);
  assert.deepEqual(money.map(item => cutLabel(item.settings)), ['Fin de mes', 'Cada 30 días']);
  assert.deepEqual(hh.map(item => cutLabel(item.settings)), ['Fin de mes', 'Cada 30 días']);
  assert.equal(new Set([...money, ...hh].map(item => item.id)).size, 4);
  const switched = builtInPresentations('money', { ...monthly, mode: 'theory' });
  assert.deepEqual(switched.map(item => item.id), [money[1].id, money[0].id]);
  const custom = builtInPresentations('money', { ...monthly, cut_dates: ['2026-01-05'] });
  assert.notEqual(custom[0].id, money[0].id);
  assert.deepEqual(custom[0].settings.cut_dates, ['2026-01-05']);
});
