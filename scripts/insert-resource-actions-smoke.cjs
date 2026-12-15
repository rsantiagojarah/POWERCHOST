const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/insert-resource-actions-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Insertar insumo').click();
    const picker = page.getByRole('dialog', { name: 'Insertar insumo', exact: true });
    await picker.waitFor();
    for (const label of ['Importar precios', 'Nuevo insumo', 'Duplicar', 'Editar insumo', 'Eliminar insumo',
      'Reemplazar', 'Insertar insumo', 'Cerrar']) {
      assert.equal(await button(picker, label).count(), 1, `Falta ${label} en Insertar insumo`);
    }
    assert.equal(await picker.getByRole('table', { name: 'Resultados de insumos' }).count(), 1);
    assert.equal(await picker.getByRole('region', { name: 'Vista previa del análisis de costos' }).count(), 1);
    await page.screenshot({ path: resolve(directory, 'insertar-insumo.png') });
    await picker.getByRole('button', { name: 'Operario de prueba' }).click();
    assert.equal(await button(picker, 'Editar insumo').isDisabled(), true);
    assert.equal(await button(picker, 'Eliminar insumo').isDisabled(), true);
    assert.equal(await button(picker, 'Reemplazar').isEnabled(), true);
    assert.match(await picker.getByRole('status').first().innerText(), /revisión cerrada/);
    await button(picker, 'Importar precios').click();
    assert.equal(await button(picker, 'Desde otro presupuesto').count(), 1);
    assert.equal(await button(picker, 'Desde Excel').count(), 1);
    await button(picker, 'Desde otro presupuesto').click();
    await page.getByRole('dialog', { name: /Importar precios/i }).waitFor();
    await page.getByRole('dialog', { name: /Importar precios/i }).getByRole('button', { name: 'Cancelar' }).press('Control+n');
    assert.equal(await page.getByRole('dialog', { name: 'Datos del insumo' }).count(), 0);
    await page.getByRole('dialog', { name: /Importar precios/i }).getByRole('button', { name: 'Cancelar' }).click();

    await button(picker, 'Nuevo insumo').click();
    const creation = page.getByRole('dialog', { name: 'Datos del insumo' });
    await creation.getByLabel('Índice unificado').fill('95');
    await creation.getByText('Equipamiento permanente de obra', { exact: true }).first().waitFor();
    await creation.getByLabel('Índice unificado').fill('02');
    await creation.getByLabel('Descripción').fill('Arena de prueba');
    await creation.getByLabel('Unidad').fill('m3');
    await button(creation, 'Crear e insertar').click();
    await picker.getByRole('button', { name: 'Arena de prueba' }).waitFor();
    await picker.getByLabel('Descripción').fill('Arena');
    assert.equal(await button(picker, 'Insertar insumo').isDisabled(), true);
    await button(picker, 'Duplicar').click();
    const duplicate = page.getByRole('dialog', { name: 'Duplicar insumo' });
    assert.equal(await duplicate.getByLabel('Descripción').inputValue(), 'Arena de prueba');
    await button(duplicate, 'Cancelar').click();
    assert.equal(await picker.getByRole('button', { name: 'Arena de prueba' }).count(), 1);
    await button(picker, 'Duplicar').click();
    await duplicate.getByLabel('Descripción').fill('Arena copiada');
    await button(duplicate, 'Duplicar').click();
    assert.equal(await picker.getByLabel('Descripción').inputValue(), 'Arena');
    await picker.getByRole('button', { name: 'Arena copiada' }).waitFor();
    assert.equal(await button(picker, 'Insertar insumo').isEnabled(), true);
    await button(picker, 'Editar insumo').click();
    const editor = page.getByRole('dialog', { name: 'Editar insumo' });
    await editor.getByLabel('Descripción').fill('Grava editada');
    await button(editor, 'Aplicar').click();
    await picker.getByRole('button', { name: 'Grava editada' }).waitFor();
    assert.equal(await picker.getByLabel('Descripción').inputValue(), 'Arena');
    assert.equal(await picker.getByText('Fuera de filtros').count(), 1);
    await button(picker, 'Eliminar insumo').click();
    const deletion = page.getByRole('dialog', { name: 'Eliminar insumo' });
    await button(deletion, 'Eliminar').click();
    assert.equal(await picker.getByRole('button', { name: 'Grava editada' }).count(), 0);
    await picker.getByRole('button', { name: 'Arena de prueba' }).click();
    await button(picker, 'Duplicar').click();
    await duplicate.getByLabel('Descripción').fill('Arena destino');
    await button(duplicate, 'Duplicar').click();
    await picker.getByRole('button', { name: 'Arena destino' }).waitFor();
    await picker.getByRole('button', { name: 'Arena de prueba' }).click();
    await button(picker, 'Reemplazar').click();
    const replacement = page.getByRole('dialog', { name: /Reemplazar/i });
    await replacement.waitFor();
    await button(replacement, 'Cancelar').click();
    await button(picker, 'Reemplazar').click();
    await button(replacement, 'Seleccionar Arena destino').click();
    await button(replacement, 'Reemplazar').click();
    if (await replacement.getByRole('alert').count()) throw new Error(await replacement.getByRole('alert').innerText());
    try { await replacement.waitFor({ state: 'hidden', timeout: 3000 }); }
    catch (error) { throw new Error(`${await replacement.innerText()}\n${error}`); }
    await button(picker, 'Cerrar').click();
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.').waitFor();
    await button(page, 'Volver a abrir').click();
    const stored = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const current = stored.data.projects.find(({ id }) => id === 'layout-project').budgets.find(({ id }) => id === 'layout-budget');
    const closed = stored.data.projects.find(({ id }) => id === 'layout-project').budgets.find(({ id }) => id === 'layout-closed');
    const destination = stored.data.resources.find(({ name }) => name === 'Arena destino');
    const source = stored.data.resources.find(({ name }) => name === 'Arena de prueba');
    assert(destination);
    assert(source);
    assert.notEqual(destination.id, source.id);
    assert.notEqual(destination.code, source.code);
    assert.equal(current.prices.some(({ resource_id }) => resource_id === destination.id), false);
    assert.equal(stored.data.resources.some(({ name }) => name === 'Grava editada'), false);
    assert(current.analyses.find(({ id }) => id === 'layout-analysis-a').components.some(({ resource_id }) => resource_id === destination.id));
    assert(current.analyses.find(({ id }) => id === 'layout-analysis-b').components.every(({ resource_id }) => resource_id !== destination.id));
    assert(closed.analyses.every(({ components }) => components.some(({ resource_id }) => resource_id === 'layout-resource')));
    console.log(`Acciones del buscador comprobadas. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
