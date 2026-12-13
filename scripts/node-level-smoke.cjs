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
  const directory = await mkdtemp(resolve('.rsc/qa/tabulacion-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 960, height: 620 });
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      const title = (id, code, parent_id = null) => ({ id, code, parent_id, kind: 'title', name: id, unit: '', quantity: '0', measurements: [] });
      const item = (id, code, parent_id, analysis_id, quantity) => ({ id, code, parent_id, analysis_id, quantity,
        kind: 'item', name: id, unit: 'm3', measurements: [] });
      stored.data.projects[0].budgets[0].sub_budgets[0].nodes = [title('General', '01'), title('Subgrupo', '01.01', 'General'),
        item('Partida anidada', '01.01.01', 'Subgrupo', 'layout-analysis-a', '2'),
        item('Partida retenida', '01.02', 'General', 'layout-analysis-a', '3'), title('Segundo grupo', '02'),
        item('Partida segunda', '02.01', 'Segundo grupo', 'layout-analysis-b', '5')];
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    const before = await snapshot(page);
    const beforeTotals = await page.evaluate(async () => {
      const stored = await window.__TAURI__.core.invoke('load_workspace');
      return window.__TAURI__.core.invoke('preview_budget', { budget: stored.data.projects[0].budgets[0], resources: stored.data.resources });
    });
    await button(page, 'Subpresupuesto').click();
    const table = page.getByRole('table', { name: 'Partidas del presupuesto' });
    const row = name => table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
    const grid = page.getByLabel('Presupuesto, usa las flechas para seleccionar partidas', { exact: true });
    await row('Segundo grupo').getByText('Segundo grupo', { exact: true }).click();
    assert.equal(await button(page, '→ Aumentar nivel').count(), 1, 'Falta la tabulación derecha');
    assert(await page.getByRole('complementary', { name: 'Inserción de filas', exact: true })
      .evaluate(e => e.scrollWidth <= e.clientWidth), 'La barra izquierda no debe desbordar horizontalmente');
    for (let repeat = 0; repeat < 2; repeat++) {
      await button(table, 'Contraer General').click();
      await button(page, '→ Aumentar nivel').click();
      await row('Segundo grupo').waitFor();
      assert((await row('Segundo grupo').getAttribute('aria-current')) === 'true');
      assert.equal(await button(table, 'Contraer General').getAttribute('aria-expanded'), 'true');
      assert.equal(await row('Segundo grupo').getByRole('cell').first().innerText(), '01.03');
      await button(page, '← Reducir nivel').click();
      assert.equal(await row('Segundo grupo').getByRole('cell').first().innerText(), '02');
    }
    await row('Subgrupo').getByText('Subgrupo', { exact: true }).click();
    await grid.press('Shift+Tab');
    assert.equal(await row('Subgrupo').getByRole('cell').first().innerText(), '02');
    assert.equal(await row('Partida retenida').getByRole('cell').first().innerText(), '01.01');
    await grid.press('Tab');
    assert.equal(await row('Subgrupo').getByRole('cell').first().innerText(), '01.02');
    await grid.press('Alt+ArrowLeft');
    await grid.press('Alt+ArrowRight');
    assert.equal(await row('Subgrupo').getByRole('cell').first().innerText(), '01.02');
    await row('Partida retenida').getByText('Partida retenida', { exact: true }).click();
    await grid.press('Shift+Tab');
    assert.equal(await row('Partida retenida').getByRole('cell').first().innerText(), '02');
    await grid.press('Alt+ArrowRight');
    assert.equal(await row('Partida retenida').getByRole('cell').first().innerText(), '01.02');
    const metrado = button(page, 'Metrado de Partida retenida');
    await metrado.dblclick();
    const input = page.getByRole('textbox', { name: 'Metrado de Partida retenida', exact: true });
    await input.fill('3');
    await input.press('Tab');
    assert(!(await input.isVisible()), 'Tab conserva la salida del editor numérico');
    assert.equal(await row('Partida retenida').getByRole('cell').first().innerText(), '01.02');
    await row('General').getByText('General', { exact: true }).click();
    assert(await button(page, '→ Aumentar nivel').isDisabled());
    assert(await button(page, '← Reducir nivel').isDisabled());
    await grid.press('Tab');
    assert(!(await grid.evaluate(e => e === document.activeElement)), 'Tab permite salir cuando no hay movimiento válido');
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page);
    const current = saved.data.projects[0].budgets[0];
    const nodes = current.sub_budgets[0].nodes;
    assert.equal(nodes.find(n => n.id === 'Partida retenida').parent_id, 'General');
    assert.equal(nodes.find(n => n.id === 'Partida anidada').parent_id, 'Subgrupo');
    const omitStructure = n => Object.fromEntries(Object.entries(n).filter(([key]) => !['code', 'parent_id'].includes(key)));
    for (const node of nodes) assert.deepEqual(omitStructure(node), omitStructure(before.data.projects[0].budgets[0].sub_budgets[0].nodes.find(n => n.id === node.id)));
    assert.deepEqual(current.sub_budgets[1], before.data.projects[0].budgets[0].sub_budgets[1]);
    assert.deepEqual(saved.data.projects[0].budgets[1], before.data.projects[0].budgets[1]);
    assert.deepEqual(current.analyses, before.data.projects[0].budgets[0].analyses);
    const afterTotals = await page.evaluate(async () => {
      const stored = await window.__TAURI__.core.invoke('load_workspace');
      return window.__TAURI__.core.invoke('preview_budget', { budget: stored.data.projects[0].budgets[0], resources: stored.data.resources });
    });
    assert.equal(afterTotals.totals.direct_cost, beforeTotals.totals.direct_cost);
    await page.screenshot({ path: join(directory, 'tabulacion-960.png') });
    await page.reload();
    assert.deepEqual(await snapshot(page), saved);
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    assert(await button(page, '→ Aumentar nivel').isDisabled());
    assert(await button(page, '← Reducir nivel').isDisabled());
    console.log(`Tabulación, teclado, bloques, totales y persistencia verificados: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
