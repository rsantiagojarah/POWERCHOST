import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/price-search.ts'], bundle: true, format: 'esm', write: false });
const { searchPrices, pricesForSearch, pricePlace } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const resource = { id: 'capataz', code: '00006', name: 'Capataz', unit: 'HH' };
const other = { id: 'peon', code: '00009', name: 'Peón', unit: 'HH' };
const project = {
  id: 'obra', name: 'Obra norte', location: '',
  settings: { locality: 'Arequipa', cost_date: '2026-10-14', direct_administration: false },
  budgets: [
    { id: 'base', name: 'Base', currency: 'PEN', direct_administration: false, prices: [{ resource_id: 'capataz', amount: '10' }] },
    { id: 'arequipa', name: 'Arequipa', currency: 'PEN', prices: [{ resource_id: 'capataz', amount: '31.86' }, { resource_id: 'peon', amount: '20' }] },
    { id: 'dolares', name: 'Dólares', currency: 'USD', direct_administration: true, prices: [{ resource_id: 'capataz', amount: '9' }] },
  ],
};

test('buscar por código trae los precios del insumo con fecha y lugar', () => {
  const hits = searchPrices([project], [resource, other], undefined, { mode: 'code', code: '00006', description: '', unit: '', advanced: false });
  assert.deepEqual(hits.map(hit => hit.amount).sort(), ['10', '31.86', '9'].sort());
  const arequipa = hits.find(hit => hit.amount === '31.86');
  assert.equal(arequipa.year, '2026');
  assert.equal(arequipa.month, '10');
  assert.equal(arequipa.place, 'Arequipa');
  assert.equal(arequipa.igv, 'Con IGV');
  assert.equal(hits.find(hit => hit.amount === '9').igv, 'Sin IGV');
  assert.equal(hits.find(hit => hit.amount === '9').currency, 'USD');
});

test('la búsqueda avanzada encuentra por un fragmento y la descripción exige la unidad', () => {
  const advanced = searchPrices([project], [resource, other], undefined, { mode: 'code', code: '006', description: '', unit: '', advanced: true });
  assert.deepEqual(advanced.map(hit => hit.code), ['00006', '00006', '00006']);
  const exact = searchPrices([project], [resource, other], undefined, { mode: 'code', code: '006', description: '', unit: '', advanced: false });
  assert.equal(exact.length, 0);
  const byName = searchPrices([project], [resource, other], undefined, { mode: 'description', code: '', description: 'peon', unit: 'hh', advanced: true });
  assert.deepEqual(byName.map(hit => hit.amount), ['20']);
  const wrongUnit = searchPrices([project], [resource, other], undefined, { mode: 'description', code: '', description: 'Peón', unit: 'm2', advanced: false });
  assert.equal(wrongUnit.length, 0);
});

test('el presupuesto abierto aporta su precio aún no guardado', () => {
  const live = { ...project.budgets[0], prices: [{ resource_id: 'capataz', amount: '12.5' }] };
  const hits = searchPrices(pricesForSearch([project], live), [resource], undefined, { mode: 'code', code: '00006', description: '', unit: '', advanced: false });
  assert.equal(hits.find(hit => hit.budgetName.endsWith('Base')).amount, '12.5');
});

test('el lugar usa la localidad y, si falta, el texto de la obra', () => {
  assert.equal(pricePlace(project), 'Arequipa');
  assert.equal(pricePlace({ location: 'Lima', settings: { locality: '  ' } }), 'Lima');
  assert.equal(pricePlace({ location: '  ', settings: null }), '—');
});
