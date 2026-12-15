import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';

async function load(path) {
  const { outputFiles } = buildSync({ entryPoints: [path], bundle: true, format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
}

const { officialUnifiedIndices, prepareUnifiedIndexCatalogs, addUnifiedIndex, editUnifiedIndex,
  removeUnifiedIndex, validateResourceIndex } = await load('ui/src/unified-indices.ts');
const { splitResourceCode, resolveResourceCode } = await load('ui/src/resource-code.ts');
const { readResource } = await load('ui/src/resource-fields.ts');

test('Anexo 1 de 2026 aporta los 78 códigos vigentes sin códigos reagrupados', () => {
  const codes = officialUnifiedIndices.map(({ code }) => code);
  assert.equal(codes.length, 78);
  assert.equal(new Set(codes).size, 78);
  for (const code of ['01', '21', '47', '47-1', '80', ...Array.from({ length: 15 }, (_, i) => String(i + 81))]) {
    assert.ok(codes.includes(code), code);
  }
  for (const code of ['22', '23', '45', '64', '69', '70', '73']) assert.ok(!codes.includes(code), code);
  assert.equal(officialUnifiedIndices.find(({ code }) => code === '21')?.name, 'Cemento Portland e hidráulico');
  assert.equal(officialUnifiedIndices.find(({ code }) => code === '47-1')?.name,
    'Mano de obra de alta especialización (incluye leyes sociales)');
  assert.equal(officialUnifiedIndices.find(({ code }) => code === '95')?.name, 'Equipamiento permanente de obra');
});

test('la siembra conserva entradas propias y corrige un nombre oficial obsoleto', () => {
  const result = prepareUnifiedIndexCatalogs({ clients: [], locations: [], unified_indices: [
    { code: '01', name: 'Aceites antiguos', source: 'inei-2026' },
    { code: '96', name: 'Índice local', source: 'custom' },
  ] });
  assert.equal(result.unified_indices.length, 79);
  assert.equal(result.unified_indices.find(({ code }) => code === '01')?.name, 'Aceite y lubricante');
  assert.equal(result.unified_indices.find(({ code }) => code === '96')?.name, 'Índice local');
  assert.deepEqual(prepareUnifiedIndexCatalogs(result).unified_indices, result.unified_indices);
});

test('alta, edición y baja propias exigen unicidad y protegen oficiales y usados', () => {
  const base = prepareUnifiedIndexCatalogs();
  assert.match(addUnifiedIndex(base, '47', 'Duplicado'), /existe/i);
  assert.match(addUnifiedIndex(base, '96', ''), /nombre/i);
  const added = addUnifiedIndex(base, '96', 'Prueba local');
  assert.equal(typeof added, 'object');
  assert.equal(added.unified_indices.find(({ code }) => code === '96')?.source, 'custom');
  assert.match(editUnifiedIndex(added, '47', 'Cambio'), /oficial/i);
  const edited = editUnifiedIndex(added, '96', 'Otro nombre');
  assert.equal(edited.unified_indices.find(({ code }) => code === '96')?.name, 'Otro nombre');
  assert.match(removeUnifiedIndex(edited, '47', []), /oficial/i);
  assert.match(removeUnifiedIndex(edited, '96', [{ code: '96-00001', unified_index: '96' }]), /usado/i);
  assert.match(removeUnifiedIndex(edited, '96', [{ code: '96-00002', unified_index: null }]), /usado/i);
  const removed = removeUnifiedIndex(edited, '96', []);
  assert.ok(!removed.unified_indices.some(({ code }) => code === '96'));
});

test('47-1 genera código distinto de 47 y se vuelve a leer', () => {
  const resources = [{ id: 'a', code: '47-00001', unified_index: '47' }];
  const code = resolveResourceCode('47-1', '', resources);
  assert.deepEqual(code, { code: '47-1-00001', unified_index: '47-1' });
  assert.deepEqual(splitResourceCode(code.code), { index: '47-1', identifier: '00001' });
  assert.deepEqual(splitResourceCode('47-00001'), { index: '47', identifier: '00001' });
});

test('un índice anterior se conserva al editar; uno desconocido nuevo se rechaza', () => {
  const base = prepareUnifiedIndexCatalogs();
  assert.equal(validateResourceIndex('22', base, '22'), '22');
  assert.match(validateResourceIndex('22', base), /catálogo/i);
  assert.equal(validateResourceIndex('47-1', base), '47-1');
  assert.equal(validateResourceIndex('4', base), '04');
});

test('la ficha valida códigos manuales y mantiene un insumo heredado', () => {
  const catalogs = prepareUnifiedIndexCatalogs();
  const fields = { unified_index: '96', identifier: '', name: 'Prueba', unit: 'kg', kind: 'material' };
  assert.match(readResource(fields, [], undefined, catalogs), /catálogo/i);
  assert.equal(readResource({ ...fields, unified_index: '47-1' }, [], undefined, catalogs).code, '47-1-00001');
  const old = { id: 'old', code: '22-00001', unified_index: '22', name: 'Cemento antiguo', unit: 'kg', kind: 'material' };
  const edited = readResource({ ...fields, unified_index: '22', name: 'Cemento anterior' }, [old], old, catalogs);
  assert.equal(edited.code, '22-00001');
  assert.equal(edited.unified_index, '22');
});
