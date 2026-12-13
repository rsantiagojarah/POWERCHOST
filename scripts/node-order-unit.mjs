import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';
const { outputFiles } = buildSync({ entryPoints: ['ui/src/node-level.ts'], bundle: true, format: 'esm', write: false });
const { moveNodeOrder } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const row = (id, code, parent_id = null, kind = 'title') => ({ id, code, parent_id, kind, name: id,
  quantity: '17.5', unit: kind === 'item' ? 'm3' : '', analysis_id: kind === 'item' ? 'apu' : null, measurements: [{ id: id + '-m', length: '3' }] });
const fixture = nodes => ({ status: 'draft', sub_budgets: [{ id: 'sub', nodes }, { id: 'other', nodes: [] }], analyses: [{}], prices: [{}], footer: {} });
const codes = b => b.sub_budgets[0].nodes.map(n => [n.id, n.code, n.parent_id]);

test('down and up exchange full root blocks and renumber descendants', () => {
  const b = fixture([row('a', '01'), row('a-sub', '01.01', 'a'), row('a-item', '01.01.01', 'a-sub', 'item'),
    row('b', '02'), row('b-item', '02.01', 'b', 'item')]);
  const before = structuredClone(b);
  assert.equal(moveNodeOrder(b, 'sub', 'a', 1), true);
  assert.deepEqual(codes(b), [['b', '01', null], ['b-item', '01.01', 'b'], ['a', '02', null], ['a-sub', '02.01', 'a'], ['a-item', '02.01.01', 'a-sub']]);
  for (const n of b.sub_budgets[0].nodes) {
    const old = before.sub_budgets[0].nodes.find(r => r.id === n.id);
    assert.deepEqual(n, { ...old, code: n.code });
  }
  assert.equal(moveNodeOrder(b, 'sub', 'a', -1), true);
  assert.deepEqual(b, before);
});

test('a subtitle moves past a sibling item without changing any parents', () => {
  const b = fixture([row('root', '01'), row('sub', '01.01', 'root'), row('child', '01.01.01', 'sub', 'item'), row('sibling', '01.02', 'root', 'item'), row('outside', '02')]);
  assert.equal(moveNodeOrder(b, 'sub', 'sub', 1), true);
  assert.deepEqual(codes(b), [['root', '01', null], ['sibling', '01.01', 'root'], ['sub', '01.02', 'root'], ['child', '01.02.01', 'sub'], ['outside', '02', null]]);
});

test('limits, unknown rows, invalid directions and closed revisions do not mutate', () => {
  const b = fixture([row('root', '01'), row('first', '01.01', 'root', 'item'), row('last', '01.02', 'root', 'item')]);
  const before = structuredClone(b);
  for (const [id, dir] of [['root', -1], ['root', 1], ['first', -1], ['last', 1], ['none', 1], ['first', 0], ['first', 2]]) {
    assert.equal(moveNodeOrder(b, 'sub', id, dir), false);
    assert.deepEqual(b, before);
  }
  assert.equal(moveNodeOrder(b, 'none', 'last', -1), false);
  b.status = 'closed';
  assert.equal(moveNodeOrder(b, 'sub', 'last', -1), false);
  assert.deepEqual(b, { ...before, status: 'closed' });
});

test('storage need not be contiguous and outside root codes stay reserved', () => {
  const b = fixture([row('a', '01'), row('b', '03'), row('a-item', '01.01', 'a', 'item'), row('b-item', '03.01', 'b', 'item')]);
  b.consecutive_items = true;
  b.sub_budgets[1].nodes.push(row('other-root', '02'));
  const other = structuredClone(b.sub_budgets[1]);
  assert.equal(moveNodeOrder(b, 'sub', 'b', -1), true);
  assert.deepEqual(codes(b), [['b', '01', null], ['b-item', '01.01', 'b'], ['a', '03', null], ['a-item', '03.01', 'a']]);
  assert.deepEqual(b.sub_budgets[1], other);
  assert.deepEqual(b.analyses, [{}]);
  assert.deepEqual(b.prices, [{}]);
});
