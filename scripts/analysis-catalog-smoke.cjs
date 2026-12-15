const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const { pickAnalysis } = require('./part-picker-smoke.cjs');

const sourceWork = 'Obra de origen';
const destinationWork = 'Obra de destino';
const sourceAnalysis = 'Asentado de bloque';
const material = 'Bloque de prueba';
const firstItem = 'Muro lateral';
const secondItem = 'Muro posterior';
const duplicateName = 'Asentado independiente';
const newAnalysis = 'Alta sin insertar';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const field = (scope, name) => scope.getByLabel(name, { exact: true });
const item = (page, name) => page.getByRole('table', { name: 'Partidas del presupuesto' })
  .getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
const analysisRows = (picker) => picker.getByRole('table', { name: 'Análisis disponibles' }).getByRole('row');
const sameName = (scope, name) => scope.getByText(name, { exact: true });
const load = (page) => page.evaluate(async () => (await window.__TAURI__.core.invoke('load_workspace')).data);
const getWork = (data, name) => data.projects.find((project) => project.name === name);
const destBudget = (data) => getWork(data, destinationWork).budgets[0];

function fixture() {
  const makePart = (id, code, name, quantity, analysis_id = null) => ({
    id, code, name, quantity, analysis_id, kind: 'item', unit: 'm²', parent_id: null, measurements: [],
  });
  const makeWork = (id, name, nodes, analyses, price) => ({
    id, name, client: '', location: '', folder_id: null,
    budgets: [{
      id: `rev-${id}`, name: `Revisión ${name}`, currency: 'PEN', status: 'draft', workday_hours: '8',
      sub_budgets: [{ id: 'infraestructura', name: 'Infraestructura', nodes }],
      prices: [{ resource_id: 'bloque', amount: price }], analyses,
      footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
    }],
  });
  const analysis = {
    id: 'apu-origen', name: sourceAnalysis, unit: 'm²', productivity: '4', own_code: 'ORIG-BLK',
    components: [{ id: 'factor-bloque', resource_id: 'bloque', mode: 'quantity', factor: '2' }],
  };
  return {
    folders: [],
    resources: [{ id: 'bloque', code: '02-00001', name: material, unit: 'UND', kind: 'material', unified_index: '02' }],
    projects: [
      makeWork('destino', destinationWork, [
        makePart('muro1', '01', firstItem, '3'), makePart('muro2', '02', secondItem, '4'),
      ], [], '5'),
      makeWork('origen', sourceWork, [makePart('origen1', '01', 'Partida de origen', '1', analysis.id)], [analysis], '13.50'),
    ],
  };
}

async function seed(page) {
  await page.evaluate(async (data) => {
    const invoke = window.__TAURI__.core.invoke;
    const { revision } = await invoke('load_workspace');
    await invoke('save_workspace', { expected_revision: revision, data });
  }, fixture());
  await page.reload();
  await page.getByRole('navigation', { name: 'Vistas de trabajo' }).waitFor();
}

async function enterWork(page, name) {
  await button(page, 'Principal').click();
  await button(page, name).click();
  await button(page, `Abrir presupuesto de ${name}`).click();
}

async function save(page) {
  await button(page, 'Guardar').click();
  await sameName(page, 'Cambios guardados en SQLite.').waitFor();
}

async function selectByCode(picker, code, expectedGroup) {
  if (expectedGroup) await field(picker, 'Grupo').fill(expectedGroup);
  await field(picker, 'Código').fill(String(code));
  const codeCell = picker.page().getByRole('cell', { name: String(code), exact: true });
  const row = analysisRows(picker).filter({ has: codeCell });
  await row.waitFor();
  if (expectedGroup) assert((await row.innerText()).includes(expectedGroup));
  await row.click();
  return row;
}

async function registerAndReuse(page, sourceCode, group) {
  await enterWork(page, destinationWork);
  await item(page, firstItem).click();
  const initial = await pickAnalysis(page, 'Vincular APU');
  await selectByCode(initial, sourceCode, group);
  const summary = initial.getByRole('complementary', { name: 'Resumen de costos' });
  await sameName(summary, '27.00').last().waitFor();
  await button(initial, 'Aceptar').click();
  await initial.waitFor({ state: 'hidden' });
  await sameName(item(page, firstItem), '30.00').waitFor();
  await changeDecimal(page, `Cantidad de ${material}`, '3');
  await sameName(item(page, firstItem), '45.00').waitFor();

  await item(page, secondItem).click();
  const repeat = await pickAnalysis(page, 'Vincular APU');
  await selectByCode(repeat, sourceCode, group);
  await button(repeat, 'Aceptar').click();
  await repeat.waitFor({ state: 'hidden' });
  await sameName(item(page, secondItem), '60.00').waitFor();

  const insert = await pickAnalysis(page, '＋ Partida');
  await selectByCode(insert, sourceCode, group);
  await button(insert, 'Aceptar').click();
  await insert.waitFor({ state: 'hidden' });
  const added = item(page, sourceAnalysis);
  await button(added, `Metrado de ${sourceAnalysis}`).filter({ hasText: '???' }).waitFor();
  await added.getByRole('cell').last().filter({ hasText: '???' }).waitFor();
  await sameName(added, '15.00').waitFor();
  assert(await button(page, 'Exportar Excel').isDisabled());
}

async function saveCatalogWithoutInserting(page, sourceCode, group) {
  const duplicatePicker = await pickAnalysis(page, '＋ Partida');
  await selectByCode(duplicatePicker, sourceCode, group);
  await button(duplicatePicker, 'Duplicar').click();
  const duplicate = page.getByRole('dialog', { name: 'Duplicar análisis' });
  await field(duplicate, 'Nombre del análisis').fill(duplicateName);
  await duplicate.getByLabel(/Código propio/i).fill('DUP-BLK');
  await button(duplicate, 'Aceptar').click();
  await duplicate.waitFor({ state: 'hidden' });
  await button(duplicatePicker, 'Cancelar').click();

  const picker = await pickAnalysis(page, '＋ Partida');
  await button(picker, 'Nuevo').click();
  const form = page.getByRole('dialog', { name: 'Nuevo análisis' });
  await field(form, 'Nombre del análisis').fill('Alta cancelada');
  await button(form, 'Cancelar').click();
  await button(picker, 'Nuevo').click();
  await field(form, 'Nombre del análisis').fill(newAnalysis);
  await field(form, 'Unidad').fill('m²');
  await button(form, 'Aceptar').click();
  await form.waitFor({ state: 'hidden' });
  await button(picker, 'Cancelar').click();

  const partial = destBudget(await load(page));
  assert.equal(partial.sub_budgets[0].nodes.length, 2);
  assert.equal(partial.analyses.length, 3);
  assert(!partial.analyses.some((analysis) => analysis.name === 'Alta cancelada'));
  const dupe = partial.analyses.find((analysis) => analysis.name === duplicateName);
  assert.equal(dupe.own_code, 'DUP-BLK');
  assert.equal(dupe.components[0].factor, '2');
  assert(dupe.origin == null);
  const created = partial.analyses.find((analysis) => analysis.name === newAnalysis);
  assert(Number.isInteger(created.code));
  assert.equal(new Set(partial.analyses.map(({ code }) => code)).size, 3);
  return { code: created.code, dupeCode: dupe.code };
}

async function verifyBudgetAfterSave(page, source) {
  const data = await load(page);
  const budget = destBudget(data);
  const nodes = budget.sub_budgets[0].nodes;
  assert.deepEqual(nodes.map(({ name, quantity }) => [name, quantity]),
    [[firstItem, '3'], [secondItem, '4'], [sourceAnalysis, '']]);
  const localId = nodes[0].analysis_id;
  assert(nodes.every((node) => node.analysis_id === localId));
  const local = budget.analyses.find((analysis) => analysis.id === localId);
  assert.notEqual(local.code, source.code);
  assert.deepEqual(local.origin, { project_id: 'origen', analysis_id: source.id });
  assert.equal(local.components[0].factor, '3');
  assert.equal(budget.prices[0].amount, '5');
  assert.deepEqual(getWork(data, sourceWork).budgets[0].analyses[0], source);
}

async function editOwnCode(page, code) {
  const picker = await pickAnalysis(page, '＋ Partida');
  const row = await selectByCode(picker, code);
  await button(picker, 'Editar Datos').click();
  const form = page.getByRole('dialog', { name: 'Editar datos del análisis' });
  await form.getByLabel(/Código propio/i).fill('APU-LOCAL-N');
  await button(form, 'Aceptar').click();
  await form.waitFor({ state: 'hidden' });
  await field(picker, 'Código').fill('APU-LOCAL-N');
  await row.waitFor();
  await button(picker, 'Cancelar').click();
  await save(page);
  const analysis = destBudget(await load(page)).analyses.find((entry) => entry.code === code);
  assert.equal(analysis.own_code, 'APU-LOCAL-N');
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-catalog-'));
  const desktop = await openDesktop(directory);
  let codes;
  let source;
  try {
    const { page } = desktop;
    await seed(page);
    const origin = getWork(await load(page), sourceWork);
    source = origin.budgets[0].analyses[0];
    assert(Number.isInteger(origin.group_number));
    assert(Number.isInteger(source.code));
    const group = `Gr. Ppto ${origin.group_number}`;
    await registerAndReuse(page, source.code, group);
    codes = await saveCatalogWithoutInserting(page, source.code, group);
    await page.keyboard.press('Control+z');
    await item(page, sourceAnalysis).waitFor({ state: 'hidden' });
    await page.keyboard.press('Control+y');
    await item(page, sourceAnalysis).waitFor();
    await save(page);
    await verifyBudgetAfterSave(page, source);
  } finally {
    await desktop.close();
  }

  const reopened = await openDesktop(directory);
  try {
    const { page } = reopened;
    await enterWork(page, destinationWork);
    await verifyBudgetAfterSave(page, source);
    await editOwnCode(page, codes.code);
    const picker = await pickAnalysis(page, '＋ Partida');
    await selectByCode(picker, codes.dupeCode);
    await button(picker, 'Cancelar').click();
    await button(item(page, sourceAnalysis), `Metrado de ${sourceAnalysis}`).filter({ hasText: '???' }).waitFor();
    await changeDecimal(page, `Metrado de ${sourceAnalysis}`, '0');
    await page.getByRole('button', { name: 'Exportar Excel', exact: true }).and(page.locator('button:enabled')).waitFor();
  } finally {
    await reopened.close();
  }
  console.log(`Catálogo verificado en Tauri y SQLite. Datos de prueba: ${directory}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
