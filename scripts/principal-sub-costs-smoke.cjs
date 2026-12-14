const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const desktop = await openDesktop(await mkdtemp(resolve('.rsc/qa/principal-importes-')));
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      const b = stored.data.projects[0].budgets[0];
      b.footer = { overhead_percent: '10', profit_percent: '5', tax_percent: '18' };
      b.sub_budgets.push({ id: 'empty-sub', name: 'Sin partidas', nodes: [] });
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    const before = await snapshot(page);
    const table = page.getByRole('table', { name: 'Subpresupuestos de la revisión' });
    const row = name => table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
    await row('01 Infraestructura').getByRole('cell', { name: 'PEN 50.00', exact: true }).waitFor();
    await row('01 Infraestructura').getByRole('cell', { name: 'PEN 67.85', exact: true }).waitFor();
    await row('02 Arquitectura').getByRole('cell', { name: 'PEN 80.00', exact: true }).waitFor();
    await row('02 Arquitectura').getByRole('cell', { name: 'PEN 108.56', exact: true }).waitFor();
    await row('Sin partidas').getByRole('cell', { name: 'PEN 0.00', exact: true }).first().waitFor();
    assert.equal(await row('Sin partidas').getByRole('cell', { name: 'PEN 0.00', exact: true }).count(), 2);
    assert.deepEqual(await snapshot(page), before);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      stored.data.projects[0].budgets[0].sub_budgets[1].nodes[0].quantity = '';
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    const pending = await snapshot(page);
    await row('02 Arquitectura').getByLabel('Importe provisional', { exact: true }).first().waitFor();
    await row('01 Infraestructura').getByRole('cell', { name: 'PEN 67.85', exact: true }).waitFor();
    assert.equal(await row('01 Infraestructura').getByLabel('Importe provisional', { exact: true }).count(), 0,
      'Los datos pendientes de otro subpresupuesto no marcan un importe completo como provisional');
    assert.deepEqual(await snapshot(page), pending);
    console.log('Importes por subpresupuesto: porcentajes, vacío y provisional comprobados.');
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
