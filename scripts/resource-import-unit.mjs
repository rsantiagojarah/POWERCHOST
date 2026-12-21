import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: ['ui/src/resource-import.ts'], bundle: true, format: 'esm', write: false,
});
const {
  applyResourceImport, previewBudgetImport, previewExcelImport, selectImportCandidates,
} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const resource = (id, name, code, index, unit = 'KG') =>
  ({ id, name, code, unified_index: index, unit, kind: 'material' });
const price = (resource_id, amount) => ({ resource_id, amount });
const budget = (id, prices = [], used = []) => ({
  id, name: id, currency: 'PEN', status: 'draft', workday_hours: '8',
  sub_budgets: [], prices, analyses: [{ components: used.map((resource_id) => ({ resource_id })) }],
});
const excelRow = (row, name, amount, unified_index = null, unit = 'KG') =>
  ({ row, name, amount, unified_index, unit, kind: 'material' });
const amounts = ({ prices }) => Object.fromEntries(prices.map(({ resource_id, amount }) => [resource_id, amount]));

test('missing prices include footer-only links from the summary and sub-budgets', () => {
  const catalog = ['a', 'b', 'c'].map(id => resource(id, id, id, null));
  const source = budget('source', catalog.map(item => price(item.id, '15')));
  const target = budget('target');
  const lines = id => [{breakdown:{rows:[{resource_id:id}]}}];
  target.footer = {lines:lines('a'), sub_footers:[{lines:lines('b')}]};
  const { candidates } = previewBudgetImport(source, target, catalog);
  assert.deepEqual(candidates.map(x => x.id), ['a','b']);
  const excel = previewExcelImport([excelRow(1, 'b', '15')], target, catalog);
  assert.equal(excel.candidates[0].id, 'b');
  assert.equal(excel.candidates[0].isNew, false);
  applyResourceImport(target, catalog, selectImportCandidates(candidates, 'missing', new Set()));
  assert.deepEqual(amounts(target), {a:'15', b:'15'});
});

test('budget preview matches catalog IDs and preserves a present zero in missing mode', () => {
  const catalog = ['a', 'b', 'c', 'd', 'e']
    .map((id, n) => resource(id, id, `04-0000${n + 1}`, '04'));
  const source = budget('source', [price('a', '25.00'), price('b', '50.00'), price('c', '9'),
    price('d', '22.00'), price('e', '8.0')]);
  const target = budget('target', [price('b', '40.00'), price('d', '0.00'), price('e', '8.00')], ['a', 'd']);
  const { candidates, issues } = previewBudgetImport(source, target, catalog);
  assert.deepEqual(issues, []);
  assert.deepEqual(candidates.map(({ id }) => id), ['a', 'b', 'd']);
  assert.deepEqual(target.prices, [price('b', '40.00'), price('d', '0.00'), price('e', '8.00')]);

  for (const [mode, selection, expected] of [
    ['missing', [], { a: '25.00', b: '40.00', d: '0.00', e: '8.00' }],
    ['all', [], { a: '25.00', b: '50.00', d: '22.00', e: '8.00' }],
    ['selected', ['b'], { b: '50.00', d: '0.00', e: '8.00' }],
  ]) {
    const draft = structuredClone(target);
    applyResourceImport(draft, catalog, selectImportCandidates(candidates, mode, new Set(selection)));
    assert.deepEqual(amounts(draft), expected);
  }
  assert.equal(amounts(source).b, '50.00');
  assert.throws(() => previewBudgetImport(target, target, catalog), /otro presupuesto/i);
  assert.throws(() => previewBudgetImport({ ...source, currency: 'USD' }, target, catalog), /moneda/i);
});

test('Excel assigns unique codes and keeps blank prices out of existing price records', () => {
  const catalog = [resource('arena', 'Arena gruesa', '04-00001', '4'),
    resource('used', 'Cal', 'IMP-00001', null)];
  const rows = [excelRow(2, '  ARENA   GRUESA ', '50.00', '04', 'kg'),
    excelRow(3, 'Cal', null), excelRow(4, 'Piedra', null),
    excelRow(5, 'Grava', '0', '04')];
  const target = budget('draft', [price('arena', '40.00'), price('used', '9.00')]);
  const { candidates, issues } = previewExcelImport(rows, target, catalog);
  assert.deepEqual(issues, []);
  assert.deepEqual(candidates.map(({ row }) => row), [2, 4, 5]);
  assert.deepEqual(candidates.map(({ resource: row }) => row.code), ['04-00001', 'IMP-00002', '04-00002']);
  assert.deepEqual(candidates.map(({ resource: row }) => row.unified_index), ['4', null, '04']);

  const missing = structuredClone(target);
  const missingCatalog = structuredClone(catalog);
  applyResourceImport(missing, missingCatalog, selectImportCandidates(candidates, 'missing', new Set()));
  assert.equal(amounts(missing).arena, '40.00');
  assert.equal(amounts(missing).used, '9.00');
  assert.equal(amounts(missing)[candidates[1].id], undefined);
  assert.equal(amounts(missing)[candidates[2].id], '0');
  assert.equal(missingCatalog.length, 4);

  const all = structuredClone(target);
  const allCatalog = structuredClone(catalog);
  applyResourceImport(all, allCatalog, selectImportCandidates(candidates, 'all', new Set()));
  assert.equal(amounts(all).arena, '50.00');
  assert.equal(allCatalog.length, 4);

  const chosen = structuredClone(target);
  const chosenCatalog = structuredClone(catalog);
  applyResourceImport(chosen, chosenCatalog,
    selectImportCandidates(candidates, 'selected', new Set([candidates[1].id])));
  assert.deepEqual(amounts(chosen), amounts(target));
  assert.equal(chosenCatalog.at(-1).name, 'Piedra');
  assert.equal(chosenCatalog.length, 3);
});

test('Excel flags ambiguous and conflicting rows and deduplicates equal prices', () => {
  const catalog = [resource('a', 'Piedra', '02-00001', '02'), resource('b', 'Piedra', '04-00001', '04')];
  const rows = [
    excelRow(2, 'Piedra', '99'), excelRow(3, 'Piedra', '12.00', '02'),
    excelRow(4, 'piedra', '12.0', '2'), excelRow(5, 'Piedra', '1', '04'),
    excelRow(6, 'Piedra', '2', '04'), excelRow(7, 'Arcilla', '4', '06'),
    excelRow(8, 'Arcilla', '5'), excelRow(9, 'Cal', null), excelRow(10, 'Cal', '10'),
  ];
  const { candidates, issues } = previewExcelImport(rows, budget('draft'), catalog);
  assert.deepEqual(candidates.map(({ row, incoming }) => [row, incoming]), [[3, '12.00'], [10, '10']]);
  assert.deepEqual(issues.map(({ row }) => row), [2, 5, 6, 7, 8]);
});

test('a padded IU matches a catalog code from older data and reimport is idempotent', () => {
  const catalog = [resource('legacy', 'Piedra', '04-00001', '  ')];
  const target = budget('draft');
  const rows = [excelRow(2, 'Piedra', '40.00', '4'), excelRow(3, 'Grava', '48')];
  const preview = previewExcelImport(rows, target, catalog);
  assert.equal(preview.candidates[0].id, 'legacy');
  assert.equal(preview.candidates[0].isNew, false);
  applyResourceImport(target, catalog, preview.candidates);
  assert.deepEqual(previewExcelImport(rows, target, catalog), { candidates: [], issues: [] });
});

test('a blank IU cannot distinguish an existing insumo from a new one in the same workbook', () => {
  const catalog = [resource('a', 'Arena', '04-00001', '04')];
  const target = budget('draft', [price('a', '40.00')]);
  const rows = [excelRow(2, 'Arena', '60', '05'), excelRow(3, 'Arena', '50')];
  for (const order of [rows, [...rows].reverse()]) {
    const { candidates, issues } = previewExcelImport(order, target, catalog);
    assert.deepEqual(candidates.map(({ row, isNew }) => [row, isNew]), [[2, true]]);
    assert.deepEqual(issues.map(({ row }) => row), [3]);
  }
});

test('applying a stale preview fails before any price or catalog mutation', () => {
  const catalog = [resource('a', 'Arena', '04-00001', '04')];
  const target = budget('draft', [price('a', '40.00')]);
  const { candidates } = previewExcelImport([
    excelRow(2, 'Grava', '52'), excelRow(3, 'Arena', '50.00', '04'),
  ], target, catalog);
  const staleBudget = budget('draft', [price('a', '41.00')]);
  assert.throws(() => applyResourceImport(staleBudget, catalog, candidates), /vista previa/i);
  assert.deepEqual(amounts(staleBudget), { a: '41.00' });
  assert.equal(catalog.length, 1);

  const catalogCollision = [...catalog, resource('b', 'Grava', '03-00002', null)];
  assert.throws(() => applyResourceImport(target, catalogCollision, candidates), /vista previa/i);
  assert.equal(catalogCollision.length, 2);
  assert.deepEqual(amounts(target), { a: '40.00' });

  assert.throws(() => applyResourceImport({ ...target, status: 'closed' }, catalog, candidates), /borrador/i);
  assert.throws(() => applyResourceImport(target, catalog, [candidates[1], candidates[1]]), /vista previa/i);
});
