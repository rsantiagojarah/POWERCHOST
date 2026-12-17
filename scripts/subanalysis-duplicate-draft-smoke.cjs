const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/subanalysis-duplicate-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await button(page, 'Subpresupuesto').click();
    assert.equal(await page.getByRole('button', { name: 'Nueva subpartida', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Nuevo APU', exact: true }).count(), 0);
    await button(page, 'Insertar subpartida').click();
    const subPicker = page.getByRole('dialog', { name: 'Buscador de análisis de costos' });
    await button(subPicker, 'Nuevo').click();
    const created = page.getByRole('dialog', { name: 'Nuevo análisis' });
    await created.getByLabel('Nombre del análisis', { exact: true }).fill('Subpartida pendiente');
    await button(created, 'Aceptar').click();
    await created.waitFor({ state: 'hidden' });
    await button(subPicker, 'Aceptar').click();
    await subPicker.waitFor({ state: 'hidden' });
    await button(page, '＋ Partida').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de análisis de costos' });
    await picker.getByLabel('Descripción', { exact: true }).fill('Análisis A');
    await button(picker, 'Análisis A').click();
    await button(picker, 'Duplicar').click();
    const duplicate = page.getByRole('dialog', { name: 'Duplicar análisis' });
    await duplicate.getByLabel('Nombre del análisis').fill('Análisis duplicado');
    await button(duplicate, 'Aceptar').click();
    await duplicate.waitFor({ state: 'hidden' });
    await button(picker, 'Análisis duplicado').waitFor();
    await button(picker, 'Aceptar').click();
    await page.getByText('Análisis duplicado', { exact: true }).first().waitFor();
    const beforeSave = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const stored = beforeSave.data.projects[0].budgets[0].analyses;
    assert(stored.some(a => a.name === 'Subpartida pendiente'));
    assert(!stored.some(a => a.name === 'Análisis duplicado'));
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.').waitFor();
    const saved = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const analyses = saved.data.projects[0].budgets[0].analyses;
    const nested = analyses.find(a => a.name === 'Subpartida pendiente');
    const original = analyses.find(a => a.name === 'Análisis A');
    const copy = analyses.find(a => a.name === 'Análisis duplicado');
    assert(nested && original && copy);
    assert.equal(original.components.find(c => c.sub_analysis_id)?.sub_analysis_id, nested.id);
    assert.equal(copy.components.find(c => c.sub_analysis_id)?.sub_analysis_id, nested.id);
    console.log(`Duplicación del APU con subpartida pendiente comprobada en ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
