import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/resource-picker-actions.ts'], bundle: true, format: 'esm', write: false });
const { duplicateResource, resourceMutationBlock, removeUnreferencedResource } =
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const resource = (id) => ({ id, code: `04-${id}`, name: id, unit: 'KG', kind: 'material' });
const budget = (status, components = [], prices = []) => ({ status, footer: {},
  analyses: [{ components: components.map((resource_id) => ({ resource_id })) }], prices });
const workspace = (...budgets) => ({ resources: [resource('a'), resource('b'), resource('c'), resource('d')],
  projects: [{ budgets }] });

test('closed revisions protect catalog edits through APU and price references', () => {
  const data = workspace(budget('closed', ['a'], [{ resource_id: 'b', amount: '5' }]));
  assert.match(resourceMutationBlock(data, 'a', 'edit'), /revisión cerrada/i);
  assert.match(resourceMutationBlock(data, 'b', 'edit'), /revisión cerrada/i);
  assert.equal(resourceMutationBlock(data, 'c', 'edit'), undefined);
});

test('deleting rejects any component or price reference and leaves the catalog intact', () => {
  const data = workspace(budget('draft', ['a'], [{ resource_id: 'b', amount: '0' }]));
  const original = structuredClone(data);
  assert.match(removeUnreferencedResource(data, 'a'), /APU/i);
  assert.match(removeUnreferencedResource(data, 'b'), /precio/i);
  assert.deepEqual(data, original);
  assert.equal(removeUnreferencedResource(data, 'c'), undefined);
  assert.equal(data.resources.some(({ id }) => id === 'c'), false);
  assert.equal(removeUnreferencedResource(data, 'missing'), 'El insumo ya no existe.');
});

test('references in a second project also block deletion and a closed price blocks editing', () => {
  const data = workspace(budget('draft'));
  data.projects.push({ budgets: [budget('draft', ['c']), budget('closed', [], [{ resource_id: 'd', amount: '0' }])] });
  assert.match(resourceMutationBlock(data, 'c', 'delete'), /APU/i);
  assert.match(resourceMutationBlock(data, 'd', 'edit'), /revisión cerrada/i);
  assert.equal(removeUnreferencedResource(data, 'a'), undefined);
  assert.equal(data.resources.length, 3);
});

test('unpriced footer references protect resources in the summary and custom designs', () => {
  const target = budget('draft');
  const lines = id => [{breakdown:{rows:[{resource_id:id}]}}];
  target.footer = {lines:lines('a'),sub_footers:[{lines:lines('b')}]};
  const data = workspace(target);
  for (const id of ['a','b']) {
    assert.match(removeUnreferencedResource(data,id), /desagregado/);
    assert.equal(resourceMutationBlock(data,id,'edit'),undefined);
  }
  target.status = 'closed';
  for (const id of ['a','b']) assert.match(resourceMutationBlock(data,id,'edit'), /cerrada/);
});

test('duplicate of an imported resource without IU receives a distinct IMP code', () => {
  const original = { id: 'imported', code: ' IMP-00001 ', unified_index: null,
    name: 'Equipo nuevo', unit: 'HM', kind: 'equipment' };
  const copy = duplicateResource(original, { unified_index: '', identifier: '', name: original.name,
    unit: original.unit, kind: original.kind }, [original]);
  assert.equal(typeof copy, 'object');
  assert.equal(copy.code, 'IMP-00002');
  assert.equal(copy.unified_index, null);
  assert.notEqual(copy.id, original.id);
});

test('indexed duplicate skips a legacy code with surrounding spaces', () => {
  const original = { id: 'indexed', code: ' 47-00001 ', unified_index: '47',
    name: 'Operario', unit: 'HH', kind: 'labor' };
  const copy = duplicateResource(original, { unified_index: '47', identifier: '', name: original.name,
    unit: original.unit, kind: original.kind }, [original]);
  assert.equal(typeof copy, 'object');
  assert.equal(copy.code, '47-00002');
});
