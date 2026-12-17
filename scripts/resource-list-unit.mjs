import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/resource-list.ts'], bundle: true, format: 'esm', write: false });
const { resourceHasPrice, columnTextMatches, columnsMatch, compareListedResources } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

test('un insumo sin importe no cuenta como precio', () => {
  assert.equal(resourceHasPrice(undefined), false);
  assert.equal(resourceHasPrice(''), false);
  assert.equal(resourceHasPrice('0'), true);
});

test('cada columna filtra por fragmento o por el inicio del texto visible', () => {
  assert.equal(columnTextMatches('Agua', 'gua', true), true);
  assert.equal(columnTextMatches('Agua', 'gua', false), false);
  assert.equal(columnTextMatches('Agua', 'agua', false), true);
  assert.equal(columnTextMatches('40.00', '40', false), true);
  assert.equal(columnsMatch({ name: 'Agua', unit: 'M3' }, { name: 'ag', unit: 'm' }, true), true);
  assert.equal(columnsMatch({ name: 'Agua', unit: 'M3' }, { name: 'ag', unit: 'kg' }, true), false);
});

test('ordenar deja los importes vacíos al final en ambos sentidos', () => {
  const rows = [
    { index: '05', identifier: '00001', name: 'Agua', unit: 'M3', kind: 'Material', price: undefined },
    { index: '04', identifier: '00029', name: 'Arena gruesa', unit: 'M3', kind: 'Material', price: '40' },
    { index: '21', identifier: '00002', name: 'Cemento', unit: 'BOL', kind: 'Material', price: '10' },
  ];
  const byName = [...rows].sort((left, right) => compareListedResources(left, right, 'name', 'desc'));
  assert.deepEqual(byName.map((row) => row.name), ['Cemento', 'Arena gruesa', 'Agua']);
  const byPrice = [...rows].sort((left, right) => compareListedResources(left, right, 'price', 'desc'));
  assert.deepEqual(byPrice.map((row) => row.name), ['Arena gruesa', 'Cemento', 'Agua']);
  const ascending = [...rows].sort((left, right) => compareListedResources(left, right, 'price', 'asc'));
  assert.deepEqual(ascending.map((row) => row.name), ['Cemento', 'Arena gruesa', 'Agua']);
});
