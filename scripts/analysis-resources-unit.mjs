import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/analysis-resources.ts'], bundle: true, format: 'esm', write: false });
const { appendUniqueResource, updateUniqueResource, analysisResourceCodes, repeatedResourceCodes } =
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const resource = (id, code) => ({ id, code, name: id, kind: 'material', unit: 'M3' });
const a = resource('arena', '04-90005');
const b = resource('cemento', '21-90004');
const alias = resource('alias-arena', ' 04-90005 ');
const resources = [a, b, alias];
const analysis = () => ({ id: 'apu', name: 'APU', unit: 'M3', productivity: '1', components: [] });

test('the same resource or code cannot be appended twice, even with a different identity', () => {
  const target = analysis();
  assert.equal(appendUniqueResource(target, a, resources, 'one'), undefined);
  const original = structuredClone(target);
  assert.match(appendUniqueResource(target, a, resources, 'two'), /04-90005.*ya está incluido/);
  assert.match(appendUniqueResource(target, alias, resources, 'three'), /ya está incluido/);
  assert.deepEqual(target, original);
  assert.deepEqual([...analysisResourceCodes(target, resources)], ['04-90005']);
});

test('queued additions recheck the current analysis, without creating a second row', () => {
  const target = analysis();
  const stale = structuredClone(target);
  assert.equal(appendUniqueResource(stale, a, resources, 'first'), undefined);
  assert.equal(appendUniqueResource(target, a, resources, 'first'), undefined);
  assert.match(appendUniqueResource(target, a, resources, 'queued'), /ya está incluido/);
  assert.equal(target.components.length, 1);
});

test('editing to an already used code is rejected without partially changing the row', () => {
  const target = analysis();
  appendUniqueResource(target, a, resources, 'one');
  appendUniqueResource(target, b, resources, 'two');
  const original = structuredClone(target);
  assert.match(updateUniqueResource(target, resources, 'two', { resource_id: a.id, mode: 'crew', factor: '999' }), /ya está incluido/);
  assert.deepEqual(target, original);
  assert.equal(updateUniqueResource(target, resources, 'one', { resource_id: a.id, mode: 'quantity', factor: '2.5' }), undefined);
  assert.equal(target.components[0].factor, '2.5');
  assert.match(updateUniqueResource(target, resources, 'one', { resource_id: 'missing', mode: 'quantity', factor: '1' }), /ya no está disponible/);
  assert.equal(target.components[0].resource_id, a.id);
});

test('an existing code remains available to another APU and after removal', () => {
  const first = analysis();
  const other = { ...analysis(), id: 'other' };
  assert.equal(appendUniqueResource(first, a, resources, 'one'), undefined);
  assert.equal(appendUniqueResource(other, a, resources, 'two'), undefined);
  first.components = [];
  assert.equal(appendUniqueResource(first, a, resources, 'three'), undefined);
});

test('historical duplicates are reported without deleting or summing existing amounts', () => {
  const target = analysis();
  target.components = [{ id: 'old-a', resource_id: a.id, mode: 'quantity', factor: '1' },
    { id: 'old-b', resource_id: alias.id, mode: 'quantity', factor: '2' }];
  const original = structuredClone(target);
  assert.deepEqual(repeatedResourceCodes(target, resources), [' 04-90005 ']);
  assert.deepEqual(target, original);
  assert.equal(updateUniqueResource(target, resources, 'old-a', { resource_id: a.id, mode: 'quantity', factor: '3' }), undefined);
  assert.equal(target.components.length, 2);
});
