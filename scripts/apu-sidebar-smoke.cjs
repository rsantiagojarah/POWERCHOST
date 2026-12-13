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
  const directory = await mkdtemp(resolve('.rsc/qa/apu-sidebar-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      saved.data.resources.push({ id: 'sidebar-material', code: '04-10001', name: 'Material lateral', unit: 'M3', kind: 'material', unified_index: '04' });
      const budget = saved.data.projects[0].budgets[0];
      budget.prices.push({ resource_id: 'sidebar-material', amount: '5' });
      budget.analyses[0].components.push({ id: 'sidebar-component', resource_id: 'sidebar-material', mode: 'quantity', factor: '0.2' });
      await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
    });
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    const table = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios', exact: true });
    await table.waitFor();
    const sidebar = page.getByRole('complementary', { name: 'Herramientas del análisis de costos' });
    assert.equal(await sidebar.count(), 1, 'Las herramientas del APU deben estar en su barra lateral');
    assert(await button(sidebar, 'Editar aporte seleccionado').isDisabled());
    assert(await button(sidebar, 'Quitar insumo seleccionado').isDisabled());
    for (const size of [{ width: 1920, height: 1080 }, { width: 960, height: 620 }]) {
      await page.setViewportSize(size);
      const tools = await sidebar.boundingBox();
      const grid = await table.boundingBox();
      assert(tools.x + tools.width <= grid.x + 1, 'Herramientas a la izquierda de la tabla');
      const buttons = await sidebar.getByRole('button').all();
      let previous;
      for (const action of buttons) {
        const box = await action.boundingBox();
        assert(box.x >= tools.x && box.x + box.width <= tools.x + tools.width + 1);
        if (previous) assert(box.y >= previous.y + previous.height, 'Opciones distribuidas verticalmente');
        previous = box;
      }
      assert.equal(await table.getByRole('columnheader', { name: 'Acciones', exact: true }).count(), 0);
      await page.screenshot({ path: join(directory, `lateral-${size.width}.png`) });
    }
    const material = table.getByRole('row').filter({ hasText: 'Material lateral' });
    await material.getByText('Material lateral', { exact: true }).click();
    await button(sidebar, 'Editar aporte de Material lateral').click();
    const editor = page.getByRole('dialog', { name: 'Editar aporte', exact: true });
    assert.equal(await editor.getByLabel('Insumo', { exact: true }).inputValue(), 'sidebar-material');
    await editor.getByLabel('Cantidad, cuadrilla o porcentaje', { exact: true }).fill('0.3');
    await button(editor, 'Aplicar').click();
    const area = page.getByRole('region', { name: 'Insumos del APU, usa las flechas para seleccionar filas', exact: true });
    await area.focus();
    await area.press('Home');
    await button(sidebar, 'Editar aporte de Operario de prueba').click();
    assert.equal(await editor.getByLabel('Insumo', { exact: true }).inputValue(), 'layout-resource');
    await button(editor, 'Cancelar').click();
    await button(sidebar, 'Quitar Operario de prueba').click();
    const confirmation = page.getByRole('dialog', { name: 'Quitar aporte', exact: true });
    await button(confirmation, 'Cancelar').click();
    assert.equal(await table.getByRole('row').filter({ hasText: 'Operario de prueba' }).count(), 1);
    await button(sidebar, 'Quitar Operario de prueba').click();
    await button(confirmation, 'Quitar').click();
    assert.equal(await table.getByRole('row').filter({ hasText: 'Operario de prueba' }).count(), 0);
    assert.equal(await material.count(), 1);
    assert(await button(sidebar, 'Editar aporte seleccionado').isDisabled());
    await material.getByText('Material lateral', { exact: true }).click();
    const budgetTable = page.getByRole('table', { name: 'Partidas del presupuesto' });
    await budgetTable.getByText('Excavación B', { exact: true }).click();
    assert(await button(sidebar, 'Editar aporte seleccionado').isDisabled(), 'Cambiar de partida limpia la selección lateral');
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page);
    const analysis = saved.data.projects[0].budgets[0].analyses[0];
    assert.deepEqual(analysis.components.map(({ resource_id, factor }) => [resource_id, factor]), [['sidebar-material', '0.3']]);
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    await table.getByText('Operario de prueba', { exact: true }).click();
    assert(await button(sidebar, 'Editar aporte de Operario de prueba').isDisabled());
    assert(await button(sidebar, 'Quitar Operario de prueba').isDisabled());
    assert(await button(sidebar, 'Insertar insumo').isDisabled());
    assert.deepEqual(await snapshot(page), saved, 'Seleccionar una revisión cerrada no modifica datos');
    console.log(`Herramientas laterales, selección, edición y protección verificadas. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
