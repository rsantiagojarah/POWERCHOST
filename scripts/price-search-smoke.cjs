const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/price-search-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      const project = saved.data.projects[0];
      project.location = 'Arequipa';
      const source = structuredClone(project.budgets[0]);
      source.id = 'price-source';
      source.name = 'Presupuesto de Arequipa';
      source.prices = [{ resource_id: 'layout-resource', amount: '31.86' }];
      source.analyses = [];
      source.sub_budgets = [{ id: 'price-sub', name: '01', nodes: [] }];
      project.budgets.push(source);
      await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
    });
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    const sidebar = page.getByRole('complementary', { name: 'Herramientas del análisis de costos' });
    const table = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios', exact: true });
    assert(await button(sidebar, 'Buscar precio').isDisabled());
    await table.getByText('Operario de prueba', { exact: true }).click();
    await button(sidebar, 'Buscar precio').click();
    const form = page.getByRole('dialog', { name: 'Buscar precio' });
    assert.equal(await form.getByLabel('Código', { exact: true }).inputValue(), '00001');
    const row = form.getByRole('row').filter({ hasText: '31.86' });
    await row.getByText('Presupuesto de Arequipa').waitFor();
    await row.click();
    await button(form, 'Aceptar').click();
    await form.waitFor({ state: 'hidden' });
    const price = page.getByRole('button', { name: 'Precio de Operario de prueba', exact: true });
    assert.equal((await price.innerText()).trim(), '31.86');
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const amount = saved.data.projects[0].budgets[0].prices.find(item => item.resource_id === 'layout-resource').amount;
    assert.equal(amount, '31.86');
    console.log(`Búsqueda de precio aplicada al insumo seleccionado: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
