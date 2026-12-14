import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';
const { outputFiles } = buildSync({ entryPoints: ['ui/src/project-transfers.ts'], bundle: true, format: 'esm', write: false });
const { pasteProject, pasteSub, moveSub, copySub } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const item = (id, analysis = 'apu', parent = 'title') => ({ id, code: '01.01', name: id, parent_id: parent,
  kind: 'item', unit: 'M3', quantity: '2', analysis_id: analysis, measurements: [{ id: `${id}-measurement`, name: 'm', kind: 'normal', count: '1', length: '2' }] });
const fixture = () => {
  const sub = { id: 'sub', name: 'Infraestructura', nodes: [
    { id: 'title', code: '01', name: 'Título', kind: 'title', unit: '', quantity: '0', analysis_id: null, parent_id: null, measurements: [] }, item('node'), item('node2'),
  ] };
  const budget = { id: 'budget', name: 'Revisión', status: 'draft', currency: 'PEN', workday_hours: '8',
    footer: { overhead_percent: '10', profit_percent: '5', tax_percent: '18' }, sub_budgets: [sub, { id: 'other', name: 'Otra', nodes: [] }],
    analyses: [{ id: 'apu', code: 5, own_code: 'AP-1', name: 'APU', unit: 'M3', productivity: '10', components: [
      { id: 'component', resource_id: 'resource', mode: 'crew', factor: '2' }] }], prices: [{ resource_id: 'resource', amount: '25' }] };
  return { folders: [{ id: 'folder', name: 'Destino' }], resources: [{ id: 'resource', code: '47-1', kind: 'labor', unit: 'HH', name: 'Operario' }],
    projects: [{ id: 'project', name: 'Obra', client: 'Cliente', location: 'Lugar', folder_id: null, group_number: 1, budgets: [budget] }] };
};

test('project copy regenerates identities and can be pasted repeatedly without changing the source', () => {
  const data = fixture(), source = structuredClone(data.projects[0]);
  const clip = { kind: 'project', mode: 'copy', project: structuredClone(source) };
  assert.equal(pasteProject(data, clip, 'folder', 'copy1'), undefined);
  assert.equal(pasteProject(data, clip, 'folder', 'copy2'), undefined);
  assert.deepEqual(data.projects[0], source);
  const [, a, b] = data.projects;
  assert.equal(a.folder_id, 'folder'); assert.equal(a.group_number, null);
  assert.notEqual(a.name, b.name);
  assert.notEqual(a.budgets[0].id, source.budgets[0].id);
  assert.notEqual(a.budgets[0].analyses[0].id, source.budgets[0].analyses[0].id);
  assert.equal(a.budgets[0].analyses[0].code, null);
  assert.notEqual(a.budgets[0].analyses[0].components[0].id, source.budgets[0].analyses[0].components[0].id);
  assert.equal(a.budgets[0].sub_budgets[0].nodes[1].analysis_id, a.budgets[0].analyses[0].id);
  assert.notEqual(a.budgets[0].sub_budgets[0].nodes[1].measurements[0].id, source.budgets[0].sub_budgets[0].nodes[1].measurements[0].id);
  a.budgets[0].analyses[0].components[0].factor = '99';
  assert.deepEqual(data.projects[0], source);
});

test('cut moves the live project without recreating closed revisions and invalid destinations are atomic', () => {
  const data = fixture(); data.projects[0].budgets[0].status = 'closed';
  const before = structuredClone(data), clip = { kind: 'project', mode: 'cut', id: 'project', name: 'Obra' };
  assert(pasteProject(data, clip, 'missing', 'unused')); assert.deepEqual(data, before);
  assert.equal(pasteProject(data, clip, 'folder', 'unused'), undefined);
  assert.deepEqual(data.projects[0], { ...before.projects[0], folder_id: 'folder' });
  assert(pasteProject(data, { ...clip, id: 'missing' }, '', 'unused'));
});

test('project snapshots with removed client or location are rejected without adding an unsavable copy', () => {
  for (const field of ['client_id', 'location_id']) {
    const data = fixture();
    data.projects[0].settings = { [field]: 'removed' };
    const clip = { kind: 'project', mode: 'copy', project: structuredClone(data.projects[0]) };
    data.projects[0].settings = null;
    const before = structuredClone(data);
    assert(pasteProject(data, clip, 'folder', 'bad'), `${field} no debe quedar como referencia ausente`);
    assert.deepEqual(data, before);
  }
  const data = fixture();
  data.catalogs = { clients: [{ id: 'client', code: 'C', name: 'Cliente' }], locations: [{ id: 'location', code: 'L', department: 'D', province: 'P', district: 'D' }] };
  data.projects[0].settings = { client_id: 'client', location_id: 'location' };
  assert.equal(pasteProject(data, { kind: 'project', mode: 'copy', project: structuredClone(data.projects[0]) }, 'folder', 'valid'), undefined,
    'Las referencias que siguen existiendo sí permiten copiar');
});

test('sub-budget copy keeps hierarchy and shared references inside an independent APU; destination prices win', () => {
  const data = fixture(), budget = data.projects[0].budgets[0];
  budget.sub_budgets[0].nodes.forEach((node, index) => { node.code = ['10', '10.05', '10.06'][index]; });
  const source = structuredClone(budget.sub_budgets[0]);
  const clip = copySub(budget, budget.sub_budgets[0]);
  budget.prices[0].amount = '30';
  assert.equal(pasteSub(data, clip, 'project', 'budget', 'new-sub'), undefined);
  const pasted = budget.sub_budgets.at(-1);
  assert.equal(pasted.id, 'new-sub'); assert.notEqual(pasted.name, source.name);
  assert.deepEqual(budget.sub_budgets[0], source);
  assert.deepEqual(pasted.nodes.map(node => node.code), source.nodes.map(node => node.code), 'Sin numeración consecutiva se conservan los códigos originales');
  assert.equal(pasted.nodes[1].parent_id, pasted.nodes[0].id);
  assert.notEqual(pasted.nodes[0].id, source.nodes[0].id);
  assert.equal(pasted.nodes[1].analysis_id, pasted.nodes[2].analysis_id);
  assert.notEqual(pasted.nodes[1].analysis_id, 'apu');
  assert.equal(budget.analyses.length, 2); assert.equal(budget.prices[0].amount, '30');
  assert.equal(budget.analyses.at(-1).own_code, 'AP-1');
  assert.equal(budget.analyses.at(-1).components[0].factor, '2');
});

test('sub-budget rejects closed targets, mixed currencies and missing references without partial writes', () => {
  for (const change of [data => { data.projects[0].budgets[0].status = 'closed'; },
    data => { data.projects[0].budgets[0].currency = 'USD'; }, data => { data.resources = []; }]) {
    const data = fixture(), clip = copySub(data.projects[0].budgets[0], data.projects[0].budgets[0].sub_budgets[0]);
    change(data); const before = structuredClone(data);
    assert(pasteSub(data, clip, 'project', 'budget', 'bad')); assert.deepEqual(data, before);
  }
});

test('sub-budget missing prices are copied, consecutive codes avoid other roots, and order changes preserve payload', () => {
  const data = fixture(), budget = data.projects[0].budgets[0];
  const clip = copySub(budget, budget.sub_budgets[0]);
  budget.prices = []; budget.consecutive_items = true;
  assert.equal(pasteSub(data, clip, 'project', 'budget', 'copy'), undefined);
  assert.equal(budget.prices[0].amount, '25');
  assert.equal(budget.sub_budgets.at(-1).nodes[0].code, '02');
  const original = structuredClone(budget);
  assert(moveSub(budget, 'copy', -1));
  assert.deepEqual(budget, { ...original, sub_budgets: [original.sub_budgets[0], original.sub_budgets[2], original.sub_budgets[1]] });
  assert(!moveSub(budget, 'sub', -1)); assert(!moveSub(budget, 'other', 1));
  budget.status = 'closed'; const closed = structuredClone(budget);
  assert(!moveSub(budget, 'copy', 1)); assert.deepEqual(budget, closed);
});

test('new consecutive roots follow the largest existing numeric code rather than filling gaps', () => {
  const data = fixture(), budget = data.projects[0].budgets[0];
  budget.consecutive_items = true;
  budget.sub_budgets[0].nodes = [item('root-a', 'apu', null), item('root-b', 'apu', null)];
  budget.sub_budgets[0].nodes[0].code = '05'; budget.sub_budgets[0].nodes[1].code = '06';
  budget.sub_budgets[1].nodes = [{ ...item('root-c', 'apu', null), code: '07' }];
  const clip = copySub(budget, budget.sub_budgets[0]);
  assert.equal(pasteSub(data, clip, 'project', 'budget', 'numbered'), undefined);
  assert.deepEqual(budget.sub_budgets.at(-1).nodes.map(node => node.code), ['08', '09']);
  assert.deepEqual(budget.sub_budgets.slice(0,2).flatMap(sub => sub.nodes.map(node => node.code)), ['05', '06', '07']);
});
