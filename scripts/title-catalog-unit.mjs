import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

async function load(entry) {
  const { outputFiles } = buildSync({ entryPoints: [entry], bundle: true, format: 'esm', write: false,
    loader: { '.tsv': 'text' } });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
}
const { mergeTitleCatalog } = await load('ui/src/title-catalog.ts');
const { insertTitle } = await load('ui/src/node-actions.ts');
const { prepareProjectCatalogs } = await load('ui/src/project-catalog-data.ts');

test('editing project catalogs preserves confirmed title templates', () => {
  const titles = { entries: [{ id: 'a', code: '00001', name: 'Título' }], next_code: 2 };
  assert.equal(prepareProjectCatalogs({ clients: [], locations: [], titles }).titles, titles);
});

test('catalog receipt preserves the pending budget and unrelated catalogs by identity', () => {
  const stored = { revision: 1, data: { projects: [{ draft: 'pending' }], resources: [{}], folders: [],
    catalogs: { clients: [{}], locations: [{}], currencies: [{}], titles: { entries: [], next_code: 1 } } } };
  const receipt = { revision: 2, catalog: { entries: [{ id: 'a', code: '00001', name: 'Título' }], next_code: 2 } };
  const next = mergeTitleCatalog(stored, receipt);
  assert.equal(next.revision, 2);
  assert.equal(next.data.catalogs.titles, receipt.catalog);
  for (const field of ['projects', 'resources', 'folders']) assert.equal(next.data[field], stored.data[field]);
  for (const field of ['clients', 'locations', 'currencies']) assert.equal(next.data.catalogs[field], stored.data.catalogs[field]);
  assert.equal(stored.revision, 1);
  assert.equal(stored.data.catalogs.titles.entries.length, 0);
});

test('inserting a template copies its name with budget numbering and the captured parent', () => {
  const sub = { id: 'sub', nodes: [{ id: 'parent', code: '01', name: 'Padre', kind: 'title' }] };
  const budget = { status: 'draft', consecutive_items: true, sub_budgets: [sub,
    { id: 'other', nodes: [{ id: 'other-title', code: '05', kind: 'title' }] }] };
  let selected;
  const actions = { budget, sub, editBudget: edit => edit(budget), select: id => { selected = id; } };
  assert.equal(insertTitle(actions, 'CONCRETO', null), undefined);
  assert.equal(sub.nodes.at(-1).code, '06');
  assert.equal(sub.nodes.at(-1).parent_id, null);
  assert.equal(sub.nodes.at(-1).name, 'CONCRETO');
  assert.equal(sub.nodes.at(-1).id, selected);
  assert.equal(insertTitle(actions, 'CONCRETO', 'parent'), undefined);
  assert.equal(sub.nodes.at(-1).code, '01.01');
  assert.equal(sub.nodes.at(-1).parent_id, 'parent');
  assert(!('template_id' in sub.nodes.at(-1)));
  const before = structuredClone(budget);
  assert.match(insertTitle(actions, 'Fallido', 'deleted'), /superior/i);
  assert.deepEqual(budget, before);
  budget.status = 'closed';
  assert.match(insertTitle(actions, 'Fallido', null), /borrador/i);
  assert.equal(sub.nodes.length, 3);
});

test('catalog receipt supports workspaces predating project catalogs', () => {
  const stored = { revision: 0, data: { projects: [], resources: [], folders: [] } };
  const catalog = { entries: [], next_code: 3 };
  assert.deepEqual(mergeTitleCatalog(stored, { revision: 1, catalog }).data.catalogs,
    { clients: [], locations: [], titles: catalog });
});
