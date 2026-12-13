const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const apu = scope => scope.getByRole('table', { name: 'Insumos del análisis de precios unitarios', exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/apu-unique-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    const before = await snapshot(page);
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Insertar insumo').click();
    const picker = page.getByRole('dialog', { name: 'Insertar insumo', exact: true });
    const entry = picker.getByRole('table', { name: 'Resultados de insumos' }).getByRole('row').filter({ hasText: 'Operario de prueba' });
    await entry.dblclick();
    assert.equal(await apu(picker).getByRole('row').filter({ hasText: 'Operario de prueba' }).count(), 1,
      'El doble clic no debe repetir el código que ya pertenece al APU');
    assert(await button(picker, 'Insertar insumo').isDisabled(), 'El botón debe indicar que el insumo ya está incluido');
    await picker.getByText('El insumo 00001 ya está incluido en este APU.', { exact: true }).waitFor();
    await button(picker, 'Nuevo insumo').click();
    const creation = page.getByRole('dialog', { name: 'Datos del insumo' });
    await creation.getByLabel('Índice unificado', { exact: true }).fill('04');
    await creation.getByLabel('Id', { exact: true }).fill('90001');
    await creation.getByLabel('Descripción', { exact: true }).fill('Arena de prueba');
    await creation.getByLabel('Unidad', { exact: true }).fill('M3');
    await button(creation, 'Crear e insertar').click();
    const arena = apu(picker).getByRole('row').filter({ hasText: 'Arena de prueba' });
    await arena.waitFor();
    assert.equal(await arena.count(), 1);
    const results = picker.getByRole('table', { name: 'Resultados de insumos' });
    await results.getByRole('row').filter({ hasText: 'Arena de prueba' }).dblclick();
    assert.equal(await arena.count(), 1, 'El alta y su doble clic posterior conservan una sola fila');
    assert(await button(picker, 'Insertar insumo').isDisabled());
    await button(picker, 'Cerrar').click();
    await apu(page).getByText('Arena de prueba', { exact: true }).click();
    await button(page, 'Editar aporte de Arena de prueba').click();
    const edit = page.getByRole('dialog', { name: 'Editar aporte', exact: true });
    await edit.getByLabel('Insumo', { exact: true }).selectOption('layout-resource');
    await button(edit, 'Aplicar').click();
    await edit.getByRole('alert').filter({ hasText: 'ya está incluido en este APU' }).waitFor();
    await button(edit, 'Cancelar').click();
    assert.equal(await apu(page).getByRole('row').filter({ hasText: 'Operario de prueba' }).count(), 1);
    assert.equal(await apu(page).getByRole('row').filter({ hasText: 'Arena de prueba' }).count(), 1);
    await button(page, '01 Infraestructura').click();
    await button(page, '02 Arquitectura').click();
    await button(page, 'Insertar insumo').click();
    await picker.getByRole('table', { name: 'Resultados de insumos' }).getByRole('button', { name: 'Arena de prueba', exact: true }).click();
    assert(await button(picker, 'Insertar insumo').isEnabled(), 'El mismo código puede insertarse en otro APU');
    await button(picker, 'Insertar insumo').click();
    assert.equal(await apu(picker).getByRole('row').filter({ hasText: 'Arena de prueba' }).count(), 1);
    await page.keyboard.press('Control+n');
    await creation.waitFor();
    await button(creation, 'Cancelar').click();
    await button(picker, 'Cerrar').click();
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page);
    assert.deepEqual(saved.data.projects[0].budgets[1], before.data.projects[0].budgets[1], 'La revisión cerrada permanece idéntica');
    for (const analysis of saved.data.projects[0].budgets[0].analyses) {
      const ids = analysis.components.map(component => component.resource_id);
      assert.equal(new Set(ids).size, ids.length, 'Cada APU conserva un aporte por insumo');
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.deepEqual(await snapshot(page), saved, 'Reabrir conserva los datos sin duplicados');
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      const analysis = stored.data.projects[0].budgets[0].analyses[0];
      analysis.components.push({ ...analysis.components[0], id: 'historical-duplicate', factor: '2' });
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const historical = await snapshot(page);
    await button(page, 'Subpresupuesto').click();
    await page.getByRole('alert').filter({ hasText: 'Hay códigos repetidos en este APU: 00001' }).waitFor();
    assert.equal(await apu(page).getByRole('row').filter({ hasText: 'Operario de prueba' }).count(), 2,
      'Los registros históricos se muestran sin borrarlos ni fusionarlos');
    assert(await button(page, 'Guardar').isDisabled());
    assert.deepEqual(await snapshot(page), historical);
    console.log(`Insumos únicos por APU verificados en SQLite aislado. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
