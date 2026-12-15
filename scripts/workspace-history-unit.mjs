import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/workspace-history.ts'], bundle: true, format: 'esm', write: false });
const { record, startHistory, step, markSaved, mergeCatalog } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const location = { page: 'budget', selection: { project: 'p' }, folder: '' };
const data = { folders: [], projects: [{ id: 'p', budgets: [{ id: 'b', status: 'draft', analyses: [], sub_budgets: [] }] }],
  resources: [{ id: 'r', name: 'Inicial' }, { id: 's', name: 'Otro' }] };
const start = () => startHistory({ revision: 1, data });
function edit(history, change) {
  const draft = structuredClone(history.stored.data);
  change(draft);
  return record(history, location, draft);
}
const undo = h => step(h, 'past', location);
const redo = h => step(h, 'future', location);

test('50 pasos, sin duplicar ramas sin cambios ni crear operaciones vacías', () => {
  let h = start();
  for (let i = 1; i <= 53; i++) h = edit(h, d => { d.resources[0].name = String(i); });
  assert.equal(h.stored.data.projects, data.projects);
  assert.equal(h.stored.data.resources[1], data.resources[1]);
  assert.equal(h.past.length, 50);
  for (let i = 0; i < 50; i++) h = undo(h);
  assert.equal(h.stored.data.resources[0].name, '3');
  assert.equal(undo(h), h);
  assert.equal(redo(edit(h, () => {})).stored.data.resources[0].name, '4');
  assert.equal(edit(h, d => d.resources.reverse()).future.length, 0);
});

test('guardar una revisión cerrada impide deshacer el cierre y conserva las ediciones posteriores', () => {
  const closed = edit(start(), d => { d.projects[0].budgets[0].status = 'closed'; });
  const renamed = edit(closed, d => { d.resources[1].name = 'Cambio'; });
  const saved = markSaved(renamed, { revision: 2, data: structuredClone(renamed.stored.data) });
  const prior = undo(saved);
  assert.equal(prior.stored.revision, 2);
  assert.equal(prior.stored.data.resources[1].name, 'Otro');
  assert.equal(prior.past.length, 0);
  assert.equal(redo(prior).stored.data, saved.saved);
});

test('no se pierde una revisión ya guardada ni el catálogo al retroceder', () => {
  const created = edit(start(), d => d.projects[0].budgets.push({ id: 'next', status: 'draft', analyses: [], sub_budgets: [] }));
  const saved = markSaved(created, { revision: 2, data: structuredClone(created.stored.data) });
  assert.equal(saved.past.length, 0);
  const draft = edit(saved, d => d.resources.reverse());
  const merged = mergeCatalog(draft, 3, d => ({ ...d, catalogs: { titles: { entries: [{ name: 'Zapatas' }] } } }));
  const back = undo(merged);
  assert.equal(back.stored.data.catalogs.titles.entries[0].name, 'Zapatas');
  assert.equal(back.stored.data, back.saved);
  assert.equal(redo(back).stored.revision, 3);
});

test('las fórmulas conservan sus subpresupuestos y el APU mantiene su código asignado al guardar', () => {
  const created = edit(start(), d => {
    const budget = d.projects[0].budgets[0];
    budget.sub_budgets.push({ id: 'sub' });
    budget.analyses.push({ id: 'apu', code: null });
  });
  const renamed = edit(created, d => { d.resources[0].name = 'Otro nombre'; });
  const stored = structuredClone(renamed.stored.data);
  stored.projects[0].group_number = 3;
  stored.projects[0].budgets[0].analyses[0].code = 12;
  const back = undo(markSaved(renamed, { revision: 2, data: stored }));
  assert.equal(back.past.length, 0);
  assert.equal(back.stored.data.projects[0].group_number, 3);
  assert.equal(back.stored.data.projects[0].budgets[0].analyses[0].code, 12);
});
