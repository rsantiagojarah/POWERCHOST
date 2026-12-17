const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function insertSubanalysis(page, name) {
  await button(page, 'Insertar subpartida').click();
  const picker = page.getByRole('dialog', { name: 'Buscador de análisis de costos' });
  await picker.getByLabel('Descripción', { exact: true }).fill(name);
  await button(picker, name).click();
  await button(picker, 'Aceptar').click();
  await picker.waitFor({ state: 'hidden' });
}

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/subanalysis-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await button(page, 'Subpresupuesto').click();
    await insertSubanalysis(page, 'Análisis B');
    const table = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios' });
    const row = table.getByRole('row').filter({ hasText: 'Análisis B' });
    await changeDecimal(page, 'Cantidad de Análisis B', '0');
    await row.locator('td').nth(6).getByText('0.00', { exact: true }).waitFor();
    await page.keyboard.press('Control+z');
    await row.locator('td').nth(6).getByText('0.00', { exact: true }).waitFor({ state: 'hidden' });
    await page.keyboard.press('Control+z');
    await row.waitFor({ state: 'hidden' });
    await insertSubanalysis(page, 'Análisis B');
    await row.waitFor();
    await changeDecimal(page, 'Cantidad de Análisis B', '0.5');
    assert.match(await row.innerText(), /SP/);
    await row.locator('td').nth(5).getByText('20.00', { exact: true }).waitFor();
    await row.getByText('10.00', { exact: true }).waitFor();
    await changeDecimal(page, 'Cantidad de Análisis B', '');
    await row.locator('td').nth(5).getByText('20.00', { exact: true }).waitFor();
    await changeDecimal(page, 'Cantidad de Análisis B', '0.5');
    await page.screenshot({ path: resolve(directory, 'subpartida.png') });
    await row.getByText('Análisis B', { exact: true }).dblclick();
    await button(page, '← Volver al APU').waitFor();
    await changeDecimal(page, 'Cantidad de Operario de prueba', '3');
    await button(page, '← Volver al APU').click();
    await row.locator('td').nth(5).getByText('30.00', { exact: true }).waitFor();
    await row.getByText('15.00', { exact: true }).waitFor();
    await page.keyboard.press('Control+z');
    await row.locator('td').nth(5).getByText('20.00', { exact: true }).waitFor();
    await row.getByText('10.00', { exact: true }).waitFor();
    await page.keyboard.press('Control+y');
    await row.locator('td').nth(5).getByText('30.00', { exact: true }).waitFor();
    await row.getByText('15.00', { exact: true }).waitFor();
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.').waitFor();
    await button(page, 'Volver a abrir').click();
    await button(page, 'Subpresupuesto').click();
    await row.getByText('15.00', { exact: true }).waitFor();
    await button(page, 'Insumos').click();
    const resource = page.getByRole('table', { name: 'Catálogo de insumos y precios' })
      .getByRole('row').filter({ hasText: 'Operario de prueba' });
    await resource.getByRole('cell', { name: /^12\.5(?:0+)?$/ }).waitFor();
    await resource.getByRole('cell', { name: '125.00', exact: true }).waitFor();
    console.log(`Subpartida de partida existente, navegación, historial y persistencia comprobados: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
