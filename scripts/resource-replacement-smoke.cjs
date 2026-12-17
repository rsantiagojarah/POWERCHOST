const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const table = (page, name) => page.getByRole('table', { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const budgetRows = (page) => table(page, 'Partidas del presupuesto');
const apu = (page) => table(page, 'Insumos del análisis de precios unitarios');
const catalog = (page) => table(page, 'Catálogo de insumos y precios');
const row = (scope, name) => scope.getByRole('row').filter({ has: text(scope.page(), name) });
const load = (page) => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));

function resource(id, code, name, unit, kind = 'material') {
  return { id, code, name, unit, kind, unified_index: code.slice(0, 2) };
}

function analysis(id, name, quantities) {
  return {
    id, name, unit: 'M2', productivity: '1',
    components: quantities.map(([resource_id, factor]) => ({
      id: `${id}-${resource_id}`, resource_id, mode: 'quantity', factor,
    })),
  };
}

function item(id, code, name, analysis_id, quantity) {
  return { id, code, name, analysis_id, quantity, kind: 'item', unit: 'M2', parent_id: null, measurements: [] };
}

function budget(id, name, status) {
  const prices = [['arena', '50'], ['base', '97.31'], ['grava', '60'], ['operario', '30']];
  if (id !== 'actual') prices.push(['agua', '1']);
  return {
    id, name, status, currency: 'PEN', workday_hours: '8',
    footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
    prices: prices.map(([resource_id, amount]) => ({ resource_id, amount })),
    analyses: [
      analysis('mezcla', 'Mezcla compartida', [['base', '1'], ['arena', '0.056'], ['agua', '0.009']]),
      analysis('independiente', 'Aporte independiente', [['base', '1']]),
      analysis('catalogado', 'Análisis sin partida', [['agua', '0.015']]),
    ],
    sub_budgets: [
      { id: 'principal', name: 'Frente principal', nodes: [
        item('a', '01', 'Partida principal', 'mezcla', '1'),
        item('c', '02', 'Partida independiente', 'independiente', '1'),
      ] },
      { id: 'segundo', name: 'Segundo frente', nodes: [item('b', '01', 'Partida vinculada', 'mezcla', '2')] },
    ],
  };
}

function fixture() {
  return {
    folders: [],
    resources: [
      resource('agua', '05-00002', 'Agua', 'M3'),
      resource('arena', '04-00029', 'Arena gruesa', 'M3'),
      resource('grava', '04-00030', 'Grava de prueba', 'KG'),
      resource('base', '02-00001', 'Material base', 'M3'),
      resource('operario', '47-00007', 'Operario de prueba', 'HH', 'labor'),
    ],
    projects: [
      { id: 'obra', name: 'Obra de reemplazo', client: '', location: '', folder_id: null,
        budgets: [budget('actual', 'Revisión activa', 'draft'), budget('cerrada', 'Revisión cerrada', 'closed')] },
      { id: 'control', name: 'Obra de control', client: '', location: '', folder_id: null,
        budgets: [budget('otra', 'Revisión de control', 'draft')] },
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
  await button(page, 'Subpresupuesto').click();
  await page.getByRole('navigation', { name: 'Vistas de trabajo' }).waitFor();
}

async function chooseReplacement(page, sourceName, search, destinationName, factor = '1') {
  const priced = page.getByRole('checkbox', { name: 'Insumos con precio en este presupuesto' });
  if (await priced.isChecked()) await priced.uncheck();
  await catalog(page).getByRole('row', { name: new RegExp(sourceName) }).click();
  await button(page, `Reemplazar ${sourceName}`).click();
  const dialog = page.getByRole('dialog', { name: 'Reemplazar insumo', exact: true });
  await dialog.getByLabel('Buscar insumo de destino', { exact: true }).fill(search);
  await button(dialog, `Seleccionar ${destinationName}`).click();
  const factorField = dialog.getByLabel('Factor de conversión', { exact: true });
  assert.equal(await factorField.inputValue(), '1');
  if (factor !== '1') await factorField.fill(factor);
  await text(dialog, /Gr\. Ppto \d+/).first().waitFor();
  return dialog;
}

const dataBudget = (stored) => stored.data.projects[0].budgets[0];
const components = (current, id) => current.analyses.find((entry) => entry.id === id).components;
const subtotal = (page, name, value) => text(row(budgetRows(page), name), value).last().waitFor();
const analysisTotal = (page, value) =>
  text(page.getByRole('complementary', { name: 'Resumen de costos' }), value).last().waitFor();

async function unitPrice(page, name, value) {
  const price = row(budgetRows(page), name).getByRole('button', { name: /^Precio unitario de / });
  await price.filter({ hasText: value }).waitFor();
  assert.equal(await price.innerText(), value);
}

async function useAmount(page, name, quantity, partial) {
  const entry = row(catalog(page), name);
  await entry.getByRole('cell', { name: quantity, exact: true }).waitFor();
  await entry.getByRole('cell', { name: partial, exact: true }).waitFor();
}

async function verifyCancellationAndError(page, original) {
  await button(page, 'Insumos').click();
  await useAmount(page, 'Arena gruesa', /^0\.0560*$/, '2.80');
  const canceled = await chooseReplacement(page, 'Agua', '04-00029', 'Arena gruesa');
  await button(canceled, 'Cancelar').click();
  await canceled.waitFor({ state: 'hidden' });
  assert(await button(page, 'Guardar').isDisabled());

  const rejected = await chooseReplacement(page, 'Agua', 'Operario', 'Operario de prueba');
  await button(rejected, 'Reemplazar').click();
  const alert = rejected.getByRole('alert');
  await alert.waitFor();
  assert.match(await alert.innerText(), /Mezcla compartida/);
  await button(rejected, 'Cancelar').click();
  await rejected.waitFor({ state: 'hidden' });
  assert(await button(page, 'Guardar').isDisabled());
  assert.deepEqual(await load(page), original);

  await button(page, 'Subpresupuesto').click();
  await unitPrice(page, 'Partida principal', '100.11');
  await row(apu(page), 'Agua').waitFor();
  await analysisTotal(page, '100.11');
}

async function verifyMerge(page, original) {
  await button(page, 'Insumos').click();
  const dialog = await chooseReplacement(page, 'Agua', '04-00029', 'Arena gruesa');
  await button(dialog, 'Reemplazar').click();
  await dialog.waitFor({ state: 'hidden' });
  await page.keyboard.press('Control+z');
  assert(await button(page, 'Guardar').isDisabled());
  assert.equal(await page.getByText(/Recálculo pendiente/i).count(), 0);
  await page.keyboard.press('Control+y');
  assert(await button(page, 'Guardar').isEnabled());
  await useAmount(page, 'Arena gruesa', /^0\.0650*$/, '3.25');
  await button(page, 'Subpresupuesto').click();
  await row(apu(page), 'Agua').waitFor({ state: 'hidden' });
  await row(apu(page), 'Arena gruesa').getByRole('cell', { name: '3.25', exact: true }).waitFor();
  assert.equal(await row(apu(page), 'Arena gruesa').count(), 1);
  await analysisTotal(page, '100.56');
  await unitPrice(page, 'Partida principal', '100.56');
  await subtotal(page, 'Partida independiente', '97.31');
  assert.equal(await page.getByText(/Recálculo pendiente/i).count(), 0);
  assert(await button(page, 'Exportar Excel').isEnabled());
  await button(page, 'Pie de presupuesto').click();
  await text(row(table(page, 'Conceptos del pie de presupuesto'), 'Costo directo'), '398.99').waitFor();
  await button(page, 'Subpresupuesto').click();
  assert.deepEqual(await load(page), original);
  await save(page);
  await unitPrice(page, 'Partida principal', '100.56');
  return load(page);
}

async function save(page) {
  await button(page, 'Guardar').click();
  await text(page, 'Cambios guardados en SQLite.').waitFor();
}

function verifyStored(stored, original, expectedId, expectedFactor) {
  const current = dataBudget(stored);
  const previous = dataBudget(original);
  assert.equal(current.status, 'draft');
  assert.deepEqual(stored.data.resources, original.data.resources);
  assert.deepEqual(stored.data.projects[0].budgets[1], original.data.projects[0].budgets[1]);
  assert.deepEqual(stored.data.projects[1], original.data.projects[1]);
  assert.deepEqual(current.prices, previous.prices);
  assert.deepEqual(current.sub_budgets, previous.sub_budgets);
  assert.deepEqual(components(current, 'independiente'), components(previous, 'independiente'));
  assert.deepEqual(components(current, 'mezcla').map(({ id, resource_id, factor }) => [id, resource_id, factor]),
    [['mezcla-base', 'base', '1'], ['mezcla-arena', expectedId, expectedFactor]]);
  assert.deepEqual(components(current, 'catalogado').map(({ resource_id, factor }) => [resource_id, factor]),
    [[expectedId, expectedId === 'arena' ? '0.015' : '0.03']]);
  assert.deepEqual(current.analyses.map(({ id, code }) => [id, code]), previous.analyses.map(({ id, code }) => [id, code]));
}

async function verifyConversionAndRecalculation(page) {
  await button(page, 'Subpresupuesto').click();
  await unitPrice(page, 'Partida principal', '100.56');
  await analysisTotal(page, '100.56');
  await button(page, 'Insumos').click();
  await useAmount(page, 'Arena gruesa', /^0\.0650*$/, '3.25');
  const dialog = await chooseReplacement(page, 'Arena gruesa', 'Grava', 'Grava de prueba', '2');
  await text(dialog, '2 KG = 1 M3').waitFor();
  await button(dialog, 'Reemplazar').click();
  await dialog.waitFor({ state: 'hidden' });
  await useAmount(page, 'Grava de prueba', /^0\.130*$/, '7.80');
  await button(page, 'Subpresupuesto').click();
  await analysisTotal(page, '105.11');
  await unitPrice(page, 'Partida principal', '105.11');
  assert(await button(page, 'Exportar Excel').isEnabled());
  await changeDecimal(page, 'Metrado de Partida principal', '3');
  await page.keyboard.press('F5');
  await page.keyboard.press('Control+z');
  assert.equal(await button(page, 'Metrado de Partida principal').innerText(), '1');
  await unitPrice(page, 'Partida principal', '105.11');
  assert(await button(page, 'Exportar Excel').isEnabled());
  await button(page, 'Insumos').click();
  await useAmount(page, 'Grava de prueba', /^0\.130*$/, '7.80');
  await save(page);
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-reemplazo-'));
  const first = await openDesktop(directory);
  let original;
  try {
    await seed(first.page);
    original = await load(first.page);
    await verifyCancellationAndError(first.page, original);
    verifyStored(await verifyMerge(first.page, original), original, 'arena', '0.065');
  } finally { await first.close(); }

  const second = await openDesktop(directory);
  try {
    await verifyConversionAndRecalculation(second.page);
    verifyStored(await load(second.page), original, 'grava', '0.13');
  } finally { await second.close(); }

  const third = await openDesktop(directory);
  try {
    verifyStored(await load(third.page), original, 'grava', '0.13');
    await button(third.page, 'Subpresupuesto').click();
    await unitPrice(third.page, 'Partida principal', '105.11');
    await button(third.page, 'Obra y revisión').click();
    await third.page.getByRole('region', { name: 'Obra y presupuesto activos' })
      .getByRole('combobox', { name: /^Subpresupuesto\b/ }).selectOption('segundo');
    await subtotal(third.page, 'Partida vinculada', '210.22');
    await analysisTotal(third.page, '105.11');
  } finally { await third.close(); }
  console.log(`Reemplazo verificado en Tauri y SQLite. Datos temporales: ${directory}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
