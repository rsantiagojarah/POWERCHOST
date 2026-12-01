import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: ['ui/src/node-actions.ts'], bundle: true, format: 'esm', write: false,
});
const { insertAnalysisItem, nodeEditor, pasteNodes } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const row = (id, code, parent_id = null, kind = 'title') =>
  ({ id, name: id, code, parent_id, kind, unit: '', quantity: '0', measurements: [], analysis_id: null });

function fixture(consecutive_items, nodes, otherNodes) {
  const sub = { id: 'current', nodes };
  const budget = { consecutive_items, status: 'draft', analyses: [], sub_budgets: [sub, { id: 'other', nodes: otherNodes }] };
  let dialog;
  const actions = { budget, sub, open: (request) => { dialog = request; },
    edit: (edit) => edit(sub), editBudget: (edit) => edit(budget), select: () => {} };
  function saveTitle(values, current) {
    nodeEditor(actions, budget.analyses, undefined, current);
    return dialog.apply({ name: 'Título de prueba', ...values });
  }
  function insert(id, parentId) {
    insertAnalysisItem(actions, { id, name: id, unit: 'm²' }, true, parentId);
    return nodes.find(({ analysis_id }) => analysis_id === id);
  }
  return { actions, saveTitle, insert };
}

test('root title and item continue the revision sequence, with independent child numbering', () => {
  const nodes = [row('existing', '02'), row('child', '02.01', 'existing', 'item')];
  const others = [row('other', '12'), row('other-child', '999', 'other', 'item')];
  const { saveTitle, insert } = fixture(true, nodes, others);

  assert.equal(saveTitle({}), undefined);
  assert.equal(nodes.at(-1).code, '13');
  assert.equal(insert('root-item').code, '14');
  assert.equal(insert('child-item', 'existing').code, '02.02');
  assert.deepEqual(others.map(({ code }) => code), ['12', '999']);
});

test('numeric root codes are ordered exactly', () => {
  const nodes = [];
  const { insert } = fixture(true, nodes, [row('other', '9007199254740993')]);
  assert.equal(insert('root-item').code, '9007199254740994');
});

test('changing a root code protects other subbudgets without blocking edits to historical codes', () => {
  const old = row('existing', '01');
  const child = row('child', '01.01', 'existing');
  const nodes = [old, child];
  const { saveTitle } = fixture(true, nodes, [row('historical', '01'), row('other', 'A-10'), row('collision', '01.01')]);

  assert.match(saveTitle({ code: 'a-10' }, old), /ya existe/i);
  assert.match(saveTitle({ code: '01.01', parent_id: '' }, child), /otro subpresupuesto/i);
  assert.equal(saveTitle({ code: '01' }, old), undefined);
  assert.equal(old.name, 'Título de prueba');
  assert.equal(old.code, '01');
});

test('pasted root and descendants follow the new hierarchy without changing existing codes', () => {
  const nodes = [row('existing', '02'), row('existing-child', '02.01', 'existing', 'item')];
  const copied = [row('grandchild', 'manual', 'first-child', 'item'), row('source', '07'),
    row('first-child', '07.03', 'source'), row('second-child', '07.05', 'source', 'item')];
  const { actions } = fixture(true, nodes, [row('other', '12')]);

  pasteNodes(actions, copied, 'source');
  assert.deepEqual(nodes.slice(2).map(({ code }) => code), ['13', '13.01', '13.01.01', '13.02']);
  assert.equal(nodes[4].parent_id, nodes[3].id);

  pasteNodes(actions, copied, 'source', 'existing');
  assert.deepEqual(nodes.slice(6).map(({ code }) => code), ['02.02', '02.02.01', '02.02.01.01', '02.02.02']);
  assert.equal(nodes[6].parent_id, 'existing');
  assert.deepEqual(copied.map(({ code }) => code), ['manual', '07', '07.03', '07.05']);
});

test('unchecked and older budgets keep root numbering local', () => {
  for (const setting of [false, undefined]) {
    const nodes = [row('existing', '02')];
    const { actions, saveTitle, insert } = fixture(setting, nodes, [row('other', '12')]);
    assert.equal(insert('root-item').code, '01');
    assert.equal(saveTitle({ code: '12' }), undefined);
    assert.equal(nodes.at(-1).code, '12');
    pasteNodes(actions, [row('source', '08'), row('descendant', '08.07', 'source')], 'source');
    assert.deepEqual(nodes.slice(-2).map(({ code }) => code), ['03', '03.07']);
  }
});
