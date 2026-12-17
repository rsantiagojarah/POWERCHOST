import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({ entryPoints: ['ui/src/subanalysis.ts'], bundle: true, format: 'esm', write: false });
const { reachableAnalyses, cycleAncestors, wouldCreateCycle, placeSubanalysis } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const structure = buildSync({ entryPoints: ['ui/src/structure.ts'], bundle: true, format: 'esm', write: false });
const { duplicateBudget } = await import(`data:text/javascript;base64,${Buffer.from(structure.outputFiles[0].contents).toString('base64')}`);
const catalog = buildSync({ entryPoints: ['ui/src/analysis-catalog.ts'], bundle: true, format: 'esm', write: false });
const { copyCatalogGraph } = await import(`data:text/javascript;base64,${Buffer.from(catalog.outputFiles[0].contents).toString('base64')}`);

test('la copia incluye los análisis descendientes y termina ante ciclos', () => {
  const analyses = [
    { id: 'a', components: [{ sub_analysis_id: 'b' }] },
    { id: 'b', components: [{ sub_analysis_id: 'c' }] },
    { id: 'c', components: [{ sub_analysis_id: 'a' }] },
    { id: 'd', components: [] },
  ];
  assert.deepEqual([...reachableAnalyses(analyses, ['a'])].sort(), ['a', 'b', 'c']);
  assert.deepEqual([...reachableAnalyses(analyses, ['d'])], ['d']);
});

test('los candidatos que crearían ciclos se identifican de una sola pasada', () => {
  const analyses = Array.from({ length: 20000 }, (_, i) => ({ id: String(i), components: [] }));
  analyses[10].components.push({ sub_analysis_id: '11' });
  analyses[11].components.push({ sub_analysis_id: '12' });
  analyses[30].components.push({ sub_analysis_id: '11' });
  const forbidden = cycleAncestors(analyses, '12');
  assert.deepEqual([...forbidden].sort(), ['10', '11', '12', '30']);
  for (const child of ['10', '11', '12', '30', '15']) assert.equal(forbidden.has(child), wouldCreateCycle(analyses, '12', child));
});

test('la subpartida entra con cantidad vacía y puede colocarse antes de la fila marcada', () => {
  const child = { id: 'child', components: [] };
  const budget = { status: 'draft', analyses: [
    { id: 'parent', components: [{ id: 'row', resource_id: 'r', mode: 'quantity', factor: '1' }] },
    child,
  ]};
  assert.equal(placeSubanalysis(budget, 'parent', child, false, 'row'), true);
  assert.equal(budget.analyses[0].components[0].sub_analysis_id, 'child');
  assert.equal(budget.analyses[0].components[0].factor, '');
  assert.equal(budget.analyses[0].components[1].id, 'row');
  assert.equal(placeSubanalysis(budget, 'parent', budget.analyses[0], false), false);
  const created = { id: 'new', name: 'Nueva', unit: 'kg', productivity: '1', components: [] };
  assert.equal(placeSubanalysis(budget, 'parent', created, true), true);
  assert.equal(budget.analyses.at(-1).unit, 'kg');
  assert.equal(budget.analyses[0].components.at(-1).factor, '');
});

test('duplicar obra conserva los enlaces entre copias de APU', () => {
  const budget = { id: 'budget', name: 'Prueba', status: 'draft', sub_budgets: [], prices: [],
    analyses: [{ id: 'a', components: [{ id: 'x', resource_id: '', sub_analysis_id: 'b', mode: 'quantity', factor: '1' }] },
      { id: 'b', components: [] }] };
  const copy = duplicateBudget(budget, 'Copia', new Map());
  assert.equal(copy.analyses[0].components[0].sub_analysis_id, copy.analyses[1].id);
  assert.notEqual(copy.analyses[1].id, 'b');
});

test('copiar análisis entre revisiones conserva códigos propios de todas las subpartidas', () => {
  const root = { id: 'a', own_code: 'RAIZ', components: [{ id: 'sp', resource_id: '', sub_analysis_id: 'b' }] };
  const child = { id: 'b', own_code: 'PROPIA-47', components: [] };
  const copy = copyCatalogGraph({ analysis: root, project: { id: 'source' }, budget: { analyses: [root, child] } });
  assert.equal(copy.root.own_code, 'RAIZ');
  assert.equal(copy.descendants[0].own_code, 'PROPIA-47');
  assert.equal(copy.root.components[0].sub_analysis_id, copy.descendants[0].id);
});
