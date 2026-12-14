const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
const selected = table => table.locator('tbody tr[aria-selected="true"]');

async function pressBeforeRelease(page, target, row, keepFocus = false) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  try {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await row.getAttribute('aria-selected'), 'true', 'La selección debe responder antes de soltar');
    if (keepFocus) assert(await target.evaluate(element => element === document.activeElement), 'Se conserva el foco del control numérico');
  } finally { await page.mouse.up(); }
  if (keepFocus) assert(await target.evaluate(element => element === document.activeElement), 'El control numérico conserva el foco después de soltar');
}

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/apu-selection-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      const budget = saved.data.projects[0].budgets[0];
      budget.analyses[0].components[0].mode = 'crew';
      saved.data.resources.push({ id: 'selection-material', code: '04-10001', name: 'Material de prueba', unit: 'M3', kind: 'material', unified_index: '04' });
      budget.prices.push({ resource_id: 'selection-material', amount: '5' });
      budget.analyses[0].components.push({ id: 'selection-component', resource_id: 'selection-material', mode: 'quantity', factor: '0.2' });
      await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const before = await snapshot(page);
    await button(page, 'Subpresupuesto').click();
    const table = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios', exact: true });
    const worker = table.getByRole('row').filter({ hasText: 'Operario de prueba' });
    const material = table.getByRole('row').filter({ hasText: 'Material de prueba' });
    for (const size of [{ width: 1920, height: 1080 }, { width: 960, height: 620 }]) {
      await page.setViewportSize(size);
      await pressBeforeRelease(page, worker.getByText('Operario de prueba', { exact: true }), worker);
      assert.equal(await selected(table).count(), 1, 'Pulsar un insumo debe seleccionar una fila');
      assert.equal(await worker.getAttribute('aria-selected'), 'true');
      await material.getByText('Material de prueba', { exact: true }).click();
      assert.equal(await material.getAttribute('aria-selected'), 'true');
      assert.equal(await selected(table).count(), 1);
      const area = page.getByRole('region', { name: 'Insumos del APU, usa las flechas para seleccionar filas', exact: true });
      await area.press('ArrowUp');
      assert.equal(await worker.getAttribute('aria-selected'), 'true');
      await area.press('End');
      assert.equal(await material.getAttribute('aria-selected'), 'true');
      await area.press('Home');
      assert.equal(await worker.getAttribute('aria-selected'), 'true');
      await page.screenshot({ path: join(directory, `seleccion-${size.width}.png`) });
      assert(await button(page, 'Guardar').isDisabled(), 'Seleccionar y navegar no cambia el presupuesto');
    }
    for (const [label, row] of [['Cuadrilla de Operario de prueba', worker],
      ['Cantidad de Material de prueba', material], ['Precio de Operario de prueba', worker]]) {
      const control = button(page, label);
      await pressBeforeRelease(page, control, row, true);
      await page.keyboard.press('F2');
      const editor = page.getByRole('textbox', { name: label, exact: true });
      await editor.fill('9');
      await editor.press('ArrowDown');
      assert.equal(await row.getAttribute('aria-selected'), 'true');
      await editor.press('Escape');
      assert(await button(page, 'Guardar').isDisabled(), 'Cancelar la edición no cambia el presupuesto');
    }
    await button(page, 'Insertar insumo').click();
    const picker = page.getByRole('dialog', { name: 'Insertar insumo', exact: true });
    const preview = picker.getByRole('table', { name: 'Insumos del análisis de precios unitarios', exact: true });
    const previewMaterial = preview.getByRole('row').filter({ hasText: 'Material de prueba' });
    await pressBeforeRelease(page, previewMaterial.getByText('Material de prueba', { exact: true }), previewMaterial);
    assert.equal(await selected(preview).count(), 1, 'La selección local de la vista previa también funciona');
    await button(picker, 'Cerrar').click();
    await button(page, 'Cuadrilla de Operario de prueba').dblclick();
    const input = page.getByRole('textbox', { name: 'Cuadrilla de Operario de prueba', exact: true });
    await input.fill('9');
    await input.press('ArrowDown');
    assert.equal(await worker.getAttribute('aria-selected'), 'true', 'Las flechas del campo no cambian la selección de fila');
    await input.press('Escape');
    assert(await button(page, 'Guardar').isDisabled());
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    await pressBeforeRelease(page, worker.getByText('Operario de prueba', { exact: true }), worker);
    assert.equal(await worker.getAttribute('aria-selected'), 'true', 'También se puede seleccionar una fila de solo lectura');
    assert.equal(await button(page, 'Precio de Operario de prueba').count(), 0);
    assert(await button(page, 'Guardar').isDisabled());
    assert.deepEqual(await snapshot(page), before, 'La selección no escribe ni altera la revisión cerrada');
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-budget');
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Cuadrilla de Operario de prueba').dblclick();
    await input.fill('2,5');
    await input.press('Enter');
    await page.getByRole('table', { name: 'Partidas del presupuesto' }).getByRole('row').filter({ hasText: 'Excavación A' })
      .getByText('52.00', { exact: true }).waitFor();
    assert.equal(await worker.getAttribute('aria-selected'), 'true', 'Editar conserva el insumo seleccionado');
    assert.equal(await selected(table).count(), 1);
    console.log(`Selección de insumos, teclado, edición y lectura protegida verificados. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
