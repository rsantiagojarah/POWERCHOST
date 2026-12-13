import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';
const { outputFiles } = buildSync({ entryPoints: ['ui/src/node-level.ts'], bundle: true, format: 'esm', write: false });
const { changeNodeLevel, levelDestination } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const row = (id, code, parent_id = null, kind = 'title') => ({ id, code, parent_id, kind, name: id,
  unit: kind === 'item' ? 'm3' : '', quantity: '17.5', analysis_id: kind === 'item' ? 'apu' : null,
  measurements: kind === 'item' ? [{ id: `${id}-metrado`, length: '2' }] : [] });
const fixture = nodes => ({ status: 'draft', sub_budgets: [{ id: 'sub', nodes }, { id: 'other', nodes: [] }], analyses: [{ id: 'apu' }], prices: [{}], footer: {} });
const codes = budget => budget.sub_budgets[0].nodes.map(n => [n.id, n.code, n.parent_id]);

test('indent moves a full root block under its preceding title and preserves all work data', () => {
  const b = fixture([row('a', '01'), row('a-item', '01.01', 'a', 'item'), row('b', '02'), row('b-item', '02.01', 'b', 'item')]);
  const oldItem = structuredClone(b.sub_budgets[0].nodes[3]);
  assert.equal(levelDestination(b.sub_budgets[0].nodes, 'b', true), 'a');
  assert.equal(changeNodeLevel(b, 'sub', 'b', true), true);
  assert.deepEqual(codes(b), [['a', '01', null], ['a-item', '01.01', 'a'], ['b', '01.02', 'a'], ['b-item', '01.02.01', 'b']]);
  assert.deepEqual(b.sub_budgets[0].nodes[3], { ...oldItem, code: '01.02.01' });
});

test('outdent skips retained siblings instead of adopting them', () => {
  const b = fixture([row('a', '01'), row('early', '01.01', 'a'), row('child', '01.01.01', 'early', 'item'),
    row('retained', '01.02', 'a', 'item'), row('next', '02')]);
  assert.equal(changeNodeLevel(b, 'sub', 'early', false), true);
  assert.deepEqual(codes(b), [['a', '01', null], ['retained', '01.01', 'a'], ['early', '02', null], ['child', '02.01', 'early'], ['next', '03', null]]);
});

test('a nested subtitle reduces exactly one level, retaining its descendants', () => {
  const b = fixture([row('a', '01'), row('b', '01.01', 'a'), row('c', '01.01.01', 'b'),
    row('item', '01.01.01.01', 'c', 'item'), row('retained', '01.01.02', 'b'), row('sibling', '01.02', 'a')]);
  assert.equal(changeNodeLevel(b, 'sub', 'c', false), true);
  assert.deepEqual(codes(b), [['a', '01', null], ['b', '01.01', 'a'], ['retained', '01.01.01', 'b'],
    ['c', '01.02', 'a'], ['item', '01.02.01', 'c'], ['sibling', '01.03', 'a']]);
});

test('invalid moves and closed budgets leave all data untouched', () => {
  const b = fixture([row('a', '01'), row('first', '01.01', 'a', 'item'), row('second', '01.02', 'a', 'item')]);
  const before = structuredClone(b);
  for (const [id, inward] of [['a', false], ['a', true], ['first', true], ['second', true], ['missing', false]]) {
    assert.equal(levelDestination(b.sub_budgets[0].nodes, id, inward), undefined);
    assert.equal(changeNodeLevel(b, 'sub', id, inward), false);
    assert.deepEqual(b, before);
  }
  assert.equal(changeNodeLevel(b, 'missing', 'first', false), false);
  b.status = 'closed';
  assert.equal(changeNodeLevel(b, 'sub', 'first', false), false);
  assert.deepEqual(b, { ...before, status: 'closed' });
});

test('items can change level and reserve roots from other subbudgets when numbering is consecutive', () => {
  const b = fixture([row('a', '01'), row('item', '01.01', 'a', 'item')]);
  b.consecutive_items = true;
  b.sub_budgets[1].nodes = [row('outside', '02')];
  const other = structuredClone(b.sub_budgets[1]);
  assert.equal(levelDestination(b.sub_budgets[0].nodes, 'item', false), null);
  assert.equal(changeNodeLevel(b, 'sub', 'item', false), true);
  assert.deepEqual(codes(b), [['a', '01', null], ['item', '03', null]]);
  assert.deepEqual(b.sub_budgets[1], other);
  assert.equal(changeNodeLevel(b, 'sub', 'item', true), true);
  assert.deepEqual(codes(b), [['a', '01', null], ['item', '01.01', 'a']]);
});

test('hierarchy order rather than storage order determines the preceding sibling', () => {
  const b = fixture([row('b', '02'), row('a', '01'), row('a-child', '01.01', 'a', 'item'), row('b-child', '02.01', 'b', 'item')]);
  assert.equal(changeNodeLevel(b, 'sub', 'a', true), true);
  assert.deepEqual(codes(b), [['b', '01', null], ['b-child', '01.01', 'b'], ['a', '01.02', 'b'], ['a-child', '01.02.01', 'a']]);
});
