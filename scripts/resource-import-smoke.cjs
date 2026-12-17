const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const cell = (scope, name) => scope.getByRole('cell', { name, exact: true });
const row = (scope, name) => scope.getByRole('row').filter({ has: cell(scope.page(), name) });

function makeBudget(id, name, status, prices) {
  return {
    id, name, status, currency: 'PEN', workday_hours: '8',
    footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
    prices: Object.entries(prices).map(([resource_id, amount]) => ({ resource_id, amount })),
    analyses: [{ id: `${id}-apu`, name: 'Análisis de prueba', unit: 'M3', productivity: '1',
      components: ['agua', 'arena', 'equipo'].map((resource_id) => ({ id: `${id}-${resource_id}`,
        resource_id, mode: 'quantity', factor: '1' })) }],
    sub_budgets: [1, 2].map((number) => ({ id: `${id}-sub-${number}`, name: `Frente ${number}`,
      nodes: [{ id: `${id}-partida-${number}`, code: '01', name: `Vaciado ${number}`, kind: 'item',
        unit: 'M3', quantity: String(number), measurements: [], analysis_id: `${id}-apu` }] })),
  };
}

const resources = [
  { id: 'agua', code: '05-00001', name: 'Agua de prueba', unit: 'M3', kind: 'material', unified_index: '05' },
  { id: 'arena', code: '04-00001', name: 'Arena de prueba', unit: 'M3', kind: 'material', unified_index: '04' },
  { id: 'equipo', code: '48-00001', name: 'Equipo registrado', unit: 'HM', kind: 'equipment', unified_index: '48' },
];

const target = makeBudget('actual', 'Destino de prueba', 'draft', { arena: '40', equipo: '0' });
const source = makeBudget('origen', 'Origen de prueba', 'closed', { agua: '25', arena: '50', equipo: '30' });
const other = makeBudget('otra', 'Origen de prueba', 'closed', { agua: '15', arena: '60', equipo: '10' });
const fixture = {
  folders: [], resources,
  projects: [{ id: 'obra', name: 'Obra de importación', client: '', location: '', budgets: [target, source, other] }],
};

const workbook = {
  file_name: 'insumos.xlsx',
  rows: [
    { row: 2, name: 'Arena de prueba', unit: 'M3', kind: 'material', unified_index: '04', amount: '55' },
    { row: 3, name: 'Equipo nuevo', unit: 'HM', kind: 'equipment', unified_index: null, amount: null },
    { row: 4, name: 'Peón nuevo', unit: 'HH', kind: 'labor', unified_index: '47', amount: '0' },
  ],
  issues: [{ row: 5, message: 'El tipo debe ser 1, 2 o 3.' }],
};

async function saved(page) {
  return page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
}

async function openImport(page, sourceName, title) {
  await button(page, 'Importar precios').click();
  await button(page, sourceName).click();
  return page.getByRole('dialog', { name: title, exact: true });
}

async function catalogPrice(page, name, price) {
  const catalog = page.getByRole('table', { name: 'Catálogo de insumos y precios' });
  await row(catalog, name).locator('td').nth(6).and(cell(page, price)).waitFor();
}

async function budgetImport(page) {
  const dialog = await openImport(page, 'Desde otro presupuesto', 'Importar precios desde otro presupuesto');
  await dialog.getByRole('option', { name: 'Origen de prueba · Revisión 2', exact: true }).waitFor({ state: 'attached' });
  await dialog.getByRole('option', { name: 'Origen de prueba · Revisión 3', exact: true }).waitFor({ state: 'attached' });
  await dialog.getByLabel('Presupuesto de origen', { exact: true }).selectOption('origen');
  return dialog;
}

async function apply(dialog) {
  await button(dialog, 'Aplicar importación').click();
  await dialog.waitFor({ state: 'hidden' });
}

async function verifyBudgetImport(page) {
  const canceled = await budgetImport(page);
  await canceled.getByRole('radio', { name: 'Todos', exact: true }).check();
  await button(canceled, 'Cancelar').click();
  await canceled.waitFor({ state: 'hidden' });
  assert.equal(await button(page, 'Guardar').isDisabled(), true);

  const missing = await budgetImport(page);
  assert.equal(await missing.getByRole('radio', { name: 'Solo faltantes', exact: true }).isChecked(), true);
  await apply(missing);
  await catalogPrice(page, 'Agua de prueba', '25.00');
  await catalogPrice(page, 'Arena de prueba', '40.00');
  await catalogPrice(page, 'Equipo registrado', '0.00');

  const selected = await budgetImport(page);
  await selected.getByRole('radio', { name: 'Elegir insumos', exact: true }).check();
  assert.equal(await button(selected, 'Aplicar importación').isDisabled(), true);
  await selected.getByRole('checkbox', { name: /^Importar Arena de prueba/ }).check();
  await apply(selected);
  await catalogPrice(page, 'Arena de prueba', '50.00');
  await catalogPrice(page, 'Equipo registrado', '0.00');

  const all = await budgetImport(page);
  await all.getByRole('radio', { name: 'Todos', exact: true }).check();
  await apply(all);
  await catalogPrice(page, 'Equipo registrado', '30.00');

  await button(page, 'Subpresupuesto').click();
  const parts = page.getByRole('table', { name: 'Partidas del presupuesto' });
  await row(parts, 'Vaciado 1').getByText('105.00', { exact: true }).last().waitFor();
  await button(page, 'Insumos').click();
}

async function verifyExcelImport(page) {
  const native = process.env.POWERCHOST_NATIVE_IMPORT === '1';
  if (!native) {
    await page.evaluate((data) => {
      const original = window.__TAURI__;
      window.__TAURI__ = { ...original, core: { ...original.core,
        invoke: (command, args, options) => command === 'select_resource_import'
          ? Promise.resolve(data) : original.core.invoke(command, args, options),
      } };
    }, workbook);
  }
  const dialog = await openImport(page, 'Desde Excel', 'Importar insumos y precios desde Excel');
  if (native) console.log('El selector nativo espera el archivo de prueba de insumos.');
  await button(dialog, 'Seleccionar archivo Excel').click();
  await dialog.getByText(/^insumos\.xlsx?$/).waitFor({ timeout: native ? 180_000 : 8_000 });
  await dialog.getByText('Filas con errores (1)', { exact: true }).click();
  await dialog.getByText(/Fila 5.*tipo/i).waitFor();
  await dialog.getByRole('radio', { name: 'Todos', exact: true }).check();
  await apply(dialog);
  await catalogPrice(page, 'Arena de prueba', '55.00');
  await catalogPrice(page, 'Peón nuevo', '0.00');
  assert.equal(await cell(page, 'Equipo nuevo').count(), 0);
  await page.getByRole('checkbox', { name: 'Insumos con precio en este presupuesto' }).uncheck();
  await catalogPrice(page, 'Equipo nuevo', '—');
  await page.locator('.resource-list-footer').click();
  await page.keyboard.press('Control+z');
  await catalogPrice(page, 'Arena de prueba', '50.00');
  assert.equal(await cell(page, 'Equipo nuevo').count(), 0);
  assert.equal(await cell(page, 'Peón nuevo').count(), 0);
  await page.keyboard.press('Control+y');
  await catalogPrice(page, 'Arena de prueba', '55.00');
  await catalogPrice(page, 'Peón nuevo', '0.00');
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-import-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.evaluate(async (data) => {
      const { invoke } = window.__TAURI__.core;
      const { revision } = await invoke('load_workspace');
      await invoke('save_workspace', { expected_revision: revision, data });
    }, fixture);
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Insumos').click();
    const original = await saved(page);
    await verifyBudgetImport(page);
    await verifyExcelImport(page);
    assert.deepEqual(await saved(page), original);
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.').waitFor();
    await button(page, 'Volver a abrir').click();
    await catalogPrice(page, 'Arena de prueba', '55.00');
    const { data } = await saved(page);
    assert.deepEqual(data.projects[0].budgets.slice(1), original.data.projects[0].budgets.slice(1));
    assert.deepEqual(data.resources.find(({ name }) => name === 'Equipo nuevo')?.unified_index, null);
    const destinationPrices = data.projects[0].budgets[0].prices;
    assert.equal(Number(destinationPrices.find(({ resource_id }) => resource_id === 'arena')?.amount), 55);
    console.log('Importación de precios y Excel: modos, cálculo, cancelación, guardado y reapertura verificados.');
  } finally {
    await desktop.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
