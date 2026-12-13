const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/orden-bloques-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 960, height: 620 });
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      const title = (id, code, parent_id = null) => ({ id, code, parent_id, name: id, kind: 'title', unit: '', quantity: '0', measurements: [] });
      const item = (id, code, parent_id, analysis_id, quantity) => ({ id, code, parent_id, analysis_id, quantity, name: id, kind: 'item', unit: 'm3', measurements: [] });
      stored.data.projects[0].budgets[0].sub_budgets[0].nodes = [title('General', '01'), title('Subgrupo', '01.01', 'General'),
        item('Partida anidada', '01.01.01', 'Subgrupo', 'layout-analysis-a', '2'), item('Partida retenida', '01.02', 'General', 'layout-analysis-a', '3'),
        title('Segundo grupo', '02'), item('Partida segunda', '02.01', 'Segundo grupo', 'layout-analysis-b', '5')];
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    const before = await snapshot(page);
    await button(page, 'Subpresupuesto').click();
    const table = page.getByRole('table', { name: 'Partidas del presupuesto' });
    const row = name => table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
    const code = name => row(name).getByRole('cell').first().innerText();
    const grid = page.getByLabel('Presupuesto, usa las flechas para seleccionar partidas', { exact: true });
    await row('General').getByText('General', { exact: true }).click();
    await button(page, '↓ Bajar').click();
    assert.equal(await code('General'), '02', 'Bajar debe actualizar la numeración como la tabulación');
    assert.equal(await code('Subgrupo'), '02.01');
    assert.equal(await code('Partida anidada'), '02.01.01');
    assert.equal(await row('General').getAttribute('aria-current'), 'true');
    assert(await button(page, '↓ Bajar').isDisabled());
    await button(page, '↑ Subir').click();
    assert.equal(await code('General'), '01');
    assert(await button(page, '↑ Subir').isDisabled());
    await grid.focus();
    await grid.press('Alt+ArrowDown');
    assert.equal(await code('General'), '02');
    await grid.press('Alt+ArrowUp');
    assert.equal(await code('General'), '01');
    await grid.press('ArrowDown');
    assert.equal(await row('Subgrupo').getAttribute('aria-current'), 'true', 'Flechas normales siguen seleccionando');
    await grid.press('Alt+ArrowDown');
    assert.equal(await code('Subgrupo'), '01.02');
    assert.equal(await code('Partida anidada'), '01.02.01');
    assert.equal(await code('Partida retenida'), '01.01');
    await grid.press('Alt+ArrowUp');
    assert.equal(await code('Subgrupo'), '01.01');
    await row('Partida retenida').getByText('Partida retenida', { exact: true }).click();
    await grid.press('Alt+ArrowUp');
    assert.equal(await code('Partida retenida'), '01.01');
    assert.equal(await code('Subgrupo'), '01.02');
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page);
    const current = saved.data.projects[0].budgets[0];
    const oldBudget = before.data.projects[0].budgets[0];
    for (const n of current.sub_budgets[0].nodes) {
      const old = oldBudget.sub_budgets[0].nodes.find(r => r.id === n.id);
      assert.deepEqual(n, { ...old, code: n.code });
    }
    assert.deepEqual(current.sub_budgets[1], oldBudget.sub_budgets[1]);
    assert.deepEqual(saved.data.projects[0].budgets[1], before.data.projects[0].budgets[1]);
    assert.deepEqual(current.analyses, oldBudget.analyses);
    assert.deepEqual(current.prices, oldBudget.prices);
    const totals = await page.evaluate(async ({ oldBudget, current, resources }) => {
      const invoke = window.__TAURI__.core.invoke;
      return [await invoke('preview_budget', { budget: oldBudget, resources }), await invoke('preview_budget', { budget: current, resources })];
    }, { oldBudget, current, resources: saved.data.resources });
    assert.equal(totals[0].totals.direct_cost, totals[1].totals.direct_cost);
    await page.screenshot({ path: join(directory, 'subir-bajar-960.png') });
    await page.reload();
    assert.deepEqual(await snapshot(page), saved);
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    await table.getByText('Excavación A', { exact: true }).click();
    assert(await button(page, '↑ Subir').isDisabled());
    assert(await button(page, '↓ Bajar').isDisabled());
    await grid.press('Alt+ArrowDown');
    assert.deepEqual(await snapshot(page), saved);
    console.log(`Subir/bajar bloques, teclado, datos, totales y reapertura: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
