const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/subanalysis-unit-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      const budget = saved.data.projects[0].budgets[0];
      budget.analyses.find(a => a.id === 'layout-analysis-b').unit = 'kg';
      await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
    });
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Insertar subpartida').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de análisis de costos' });
    const unitFilter = picker.getByLabel('Unidad', { exact: true });
    assert.equal(await unitFilter.isDisabled(), false);
    await picker.getByLabel('Descripción', { exact: true }).fill('Análisis B');
    const catalog = picker.getByRole('table', { name: 'Análisis disponibles' });
    await catalog.getByRole('cell', { name: 'kg', exact: true }).waitFor();
    await button(picker, 'Análisis B').click();
    await button(picker, 'Aceptar').click();
    await picker.waitFor({ state: 'hidden' });
    const row = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios' })
      .getByRole('row').filter({ hasText: 'Análisis B' });
    await row.getByRole('cell', { name: 'kg', exact: true }).waitFor();
    await row.getByText('Análisis B', { exact: true }).dblclick();
    await button(page, 'Editar APU').click();
    const edit = page.getByRole('dialog', { name: 'Editar análisis' });
    await edit.getByText('kg', { exact: true }).waitFor();
    console.log(`Unidad de subpartida verificada en ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
