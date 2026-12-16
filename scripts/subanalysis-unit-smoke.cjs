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
    const form = page.getByRole('dialog', { name: 'Insertar subpartida' });
    const option = form.getByLabel('Partida o análisis').locator('option').filter({ hasText: 'Partida de arquitectura' });
    assert.match(await option.innerText(), /\(kg\)/);
    await option.evaluate(option => { option.selected = true; option.parentElement.dispatchEvent(new Event('change', { bubbles: true })); });
    await button(form, 'Insertar').click();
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
