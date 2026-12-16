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
    await button(page, 'Nueva subpartida').click();
    const child = page.getByRole('dialog', { name: 'Nueva subpartida' });
    await child.getByLabel('Descripción').fill('Subpartida pendiente');
    await child.getByLabel('Unidad').fill('m3');
    await button(child, 'Crear e insertar').click();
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
    assert(!beforeSave.data.projects[0].budgets[0].analyses.some(a => a.name === 'Subpartida pendiente'));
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
