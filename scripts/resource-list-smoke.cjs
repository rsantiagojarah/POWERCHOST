const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { join, resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { tmpdir } = require('node:os');
const { openDesktop } = require('./desktop-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const cell = (scope, name) => scope.getByRole('cell', { name, exact: true });

function resource(id, code, name, unit) {
  return { id, code, name, unit, kind: 'material', unified_index: code.slice(0, 2) };
}

const fixture = {
  folders: [],
  resources: [
    resource('agua', '05-00001', 'Agua', 'M3'),
    resource('arena', '04-00029', 'Arena gruesa', 'M3'),
    resource('cemento', '21-00002', 'Cemento', 'BOL'),
  ],
  projects: [{
    id: 'obra', name: 'Obra de listado', client: '', location: '',
    budgets: [{
      id: 'actual', name: 'Listado de prueba', status: 'draft', currency: 'PEN', workday_hours: '8',
      footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
      prices: [{ resource_id: 'arena', amount: '40' }, { resource_id: 'cemento', amount: '10' }],
      analyses: [],
      sub_budgets: [{ id: 'frente', name: '01', nodes: [] }],
    }],
  }],
};

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-listado-'));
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
    const catalog = page.getByRole('table', { name: 'Catálogo de insumos y precios' });
    const priced = page.getByRole('checkbox', { name: 'Insumos con precio en este presupuesto' });
    const advanced = page.getByRole('checkbox', { name: 'Utilizar búsqueda avanzada' });
    assert.equal(await priced.isChecked(), true);
    assert.equal(await advanced.isChecked(), true);
    const tools = page.getByRole('complementary', { name: 'Herramientas del listado de insumos' });
    const nameFilter = page.getByLabel('Filtrar Descripción');
    const toolsBox = await tools.boundingBox();
    const tableBox = await catalog.boundingBox();
    const filterBox = await nameFilter.boundingBox();
    const headerBox = await catalog.getByRole('columnheader', { name: 'Descripción', exact: true }).boundingBox();
    const advancedBox = await advanced.boundingBox();
    assert(toolsBox.x + toolsBox.width <= tableBox.x + 1, 'Las herramientas quedan a la izquierda de la tabla');
    const consolidado = await page.getByText(/^Consolidado ·/).boundingBox();
    const pricedBox = await priced.boundingBox();
    assert(Math.abs(pricedBox.y - consolidado.y) < 14, 'La casilla de precio queda en la fila del consolidado');
    assert(pricedBox.x > consolidado.x, 'La casilla de precio queda a la derecha del consolidado');
    assert(Math.abs(advancedBox.y - pricedBox.y) < 14, 'Las dos casillas quedan en la misma fila');
    assert(advancedBox.x > pricedBox.x, 'La búsqueda avanzada queda al lado de la casilla de precio');
    assert(filterBox.y < headerBox.y, 'El filtro de la columna queda encima de su título');
    assert.equal(await catalog.getByRole('columnheader', { name: 'Acciones' }).count(), 0);
    assert.equal(await button(page, 'Precio').count(), 0);
    assert.equal(await button(page, 'Recalcular todo').count(), 0);
    await page.getByText('Selecciona un insumo.', { exact: true }).waitFor();
    assert.equal(await cell(page, 'Agua').count(), 0);
    await cell(catalog, 'Arena gruesa').waitFor();
    await priced.uncheck();
    await cell(catalog, 'Agua').waitFor();
    await nameFilter.fill('gua');
    await cell(catalog, 'Agua').waitFor();
    await advanced.uncheck();
    assert.equal(await cell(page, 'Agua').count(), 0);
    await nameFilter.fill('');
    await advanced.check();
    await catalog.getByRole('row', { name: /Arena gruesa/ }).click();
    await page.locator('.resource-list-footer').getByText('Arena gruesa', { exact: true }).waitFor();
    await button(page, 'Ordenar').click();
    const sorting = page.getByRole('dialog', { name: 'Ordenar insumos' });
    await sorting.getByLabel('Columna', { exact: true }).selectOption('name');
    await sorting.getByLabel('Dirección', { exact: true }).selectOption('desc');
    await button(sorting, 'Ordenar').click();
    const names = await catalog.locator('tbody tr td:nth-child(3)').allInnerTexts();
    assert.deepEqual(names.map((name) => name.trim()), ['Cemento', 'Arena gruesa', 'Agua']);
    await catalog.getByRole('row', { name: /Arena gruesa/ }).click();
    await button(page, 'Cambiar IU').click();
    const index = page.getByRole('dialog', { name: 'Cambiar IU' });
    await index.getByLabel('Índice unificado').fill('09');
    await index.getByLabel('Índice unificado').press('Enter');
    await button(index, 'Aplicar').click();
    await catalog.getByRole('row', { name: /Arena gruesa/ }).getByRole('cell', { name: '09', exact: true }).waitFor();
    console.log('Listado de insumos: filtro, búsqueda, orden e índice unificado comprobados.');
  } finally {
    await desktop.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
