const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const { pickAnalysis, selectAnalysis, prepareAnalysis, createPart } = require('./part-picker-smoke.cjs');
const { verifyWorkCopy } = require('./work-copy-smoke.cjs');
const { stageAnalysisUnitEdit, verifyRecalculatedAnalysisUnits } = require('./analysis-unit-smoke.cjs');
const { apuTable, equipment, insertResources, labor, material, prepareResources,
  verifyEquipmentUsage } = require('./resource-smoke.cjs');

const action = (scope, name) => scope.getByRole('button', { name, exact: true });
const field = (scope, name) => scope.getByLabel(name, { exact: true });
const budgetTable = (page) => page.getByRole('table', { name: 'Partidas del presupuesto' });
const part = (page, name) => budgetTable(page).getByRole('row').filter({ hasText: name });

async function editMeasurement(page) {
  const title = 'Detalle de referencia';
  await changeDecimal(page, 'Metrado de APU A', '2,50');
  await action(page, 'Planilla de metrados').click();
  await action(page, 'Agregar detalle normal').click();
  const dialog = page.getByRole('dialog', { name: 'Agregar detalle normal' });
  await field(dialog, 'Descripción').fill(title);
  await field(dialog, 'Longitud').fill('3');
  await action(dialog, 'Aplicar').click();
  await changeDecimal(page, `Ancho de ${title}`, '2');
  await part(page, 'APU A').getByText('6', { exact: true }).waitFor();
  await action(page, 'Análisis de costos').click();
}

async function verifyIncomplete(page, directory) {
  await changeDecimal(page, `Cantidad de ${material}`, '2');
  await changeDecimal(page, `Cuadrilla de ${labor}`, '1');
  await changeDecimal(page, `Cuadrilla de ${equipment}`, '1');
  await part(page, 'APU A').getByText('1,450.56', { exact: true }).waitFor();
  await page.getByText('Cálculo provisional. Completa los datos pendientes del APU.').waitFor();
  await apuTable(page).getByRole('row').filter({ hasText: equipment }).getByText('8.0000', { exact: true }).waitFor();
  await action(page, 'Insertar insumo').click();
  const supplies = page.getByRole('dialog', { name: 'Insertar insumo' });
  await verifyEquipmentUsage(supplies, '48.00', '???');
  await action(supplies, 'Cerrar').click();
  assert(await action(page, 'Exportar Excel').isDisabled());
  await action(page, 'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.').waitFor();
  const error = await page.evaluate(async (path) => {
    const invoke = window.__TAURI__.core.invoke;
    const { data } = await invoke('load_workspace');
    try {
      await invoke('export_budget', { budget: data.projects[0].budgets[0], resources: data.resources, path });
      return '';
    } catch (failure) {
      return String(failure);
    }
  }, join(directory, 'incompleto.xlsx'));
  assert.match(error, /falta el precio del insumo.*Equipo de prueba/);
}

async function verifyUnlinkedPreview(page) {
  const currentLink = await pickAnalysis(page, 'Vincular APU');
  await action(currentLink, 'Quitar vínculo').click();
  const provisional = page.getByText('Cálculo provisional. Completa los datos pendientes del APU.');
  await action(page, 'Exportar Excel').and(page.locator('button:enabled')).waitFor();
  await provisional.waitFor({ state: 'hidden' });

  const picker = await pickAnalysis(page, '＋ Partida');
  const analyses = picker.getByRole('table', { name: 'Análisis disponibles' });
  await action(analyses, 'APU A').click();
  const summary = picker.getByRole('complementary', { name: 'Resumen de costos' });
  await summary.getByText('241.76', { exact: true }).waitFor();
  await summary.getByText('Cálculo parcial', { exact: true }).waitFor();
  const pending = apuTable(picker).getByRole('row').filter({ hasText: equipment });
  await pending.getByRole('cell', { name: '???', exact: true }).waitFor();
  await pending.getByRole('cell', { name: '8.0000', exact: true }).waitFor();
  await action(picker, 'Cancelar').click();
  await provisional.waitFor({ state: 'hidden' });
  assert(await action(page, 'Exportar Excel').isEnabled());

  const relink = await pickAnalysis(page, 'Vincular APU');
  await action(relink.getByRole('table', { name: 'Análisis disponibles' }), 'APU A').click();
  await action(relink, 'Aceptar').click();
  await part(page, 'APU A').getByText('1,450.56', { exact: true }).waitFor();
}

async function duplicateWithRetainedFilter(page, code) {
  const picker = await pickAnalysis(page, '＋ Partida');
  assert.equal(await field(picker, 'Código').inputValue(), code);
  await selectAnalysis(picker, 'APU A');
  await action(picker, 'Duplicar').click();
  const form = page.getByRole('dialog', { name: 'Duplicar análisis' });
  assert.equal(await field(form, 'Nombre del análisis').inputValue(), 'APU A');
  assert.equal(await field(form, 'Unidad').inputValue(), 'm²');
  await field(form, 'Nombre del análisis').fill('APU C');
  await action(form, 'Aceptar').click();
  assert.equal(await field(picker, 'Código').inputValue(), code);
  await picker.getByRole('table', { name: 'Análisis disponibles' })
    .getByRole('button', { name: 'APU C', exact: true, pressed: true }).waitFor();
  await action(picker, 'Aceptar').click();
  await changeDecimal(page, 'Metrado de APU C', '1');
}

async function verifySharing(page) {
  await changeDecimal(page, `Precio de ${equipment}`, '10');
  await part(page, 'APU A').getByText('321.76', { exact: true }).waitFor();
  await action(page, 'Rendimiento').click();
  const productivity = page.getByRole('textbox', { name: 'Rendimiento', exact: true });
  await productivity.fill('4');
  await productivity.press('Enter');
  await part(page, 'APU A').getByText('88.06', { exact: true }).waitFor();
  await changeDecimal(page, `Precio de ${equipment}`, '20');
  await part(page, 'APU A').getByText('648.36', { exact: true }).waitFor();
  await page.keyboard.press('F5');
  await part(page, 'APU A').getByText('108.06', { exact: true }).waitFor();

  await createPart(page, 'APU B', '1');
  const link = await pickAnalysis(page, 'Vincular APU');
  const available = link.getByRole('table', { name: 'Análisis disponibles' });
  const source = available.getByRole('row').filter({ hasText: 'APU A' });
  const code = (await source.getByRole('cell').first().innerText()).trim();
  assert(code);
  await field(link, 'Código').fill(code);
  await available.getByRole('button', { name: 'APU A', exact: true, pressed: true }).waitFor();
  await apuTable(link).getByText(material, { exact: true }).waitFor();
  await action(link, 'Aceptar').click();
  await changeDecimal(page, `Cantidad de ${material}`, '3');
  await part(page, 'APU A').getByText('678.84', { exact: true }).waitFor();
  await part(page, 'APU B').getByText('113.14', { exact: true }).first().waitFor();
  await duplicateWithRetainedFilter(page, code);
  await changeDecimal(page, `Cantidad de ${material}`, '4');
  await part(page, 'APU C').getByText('118.22', { exact: true }).first().waitFor();
  await part(page, 'APU A').getByText('113.14', { exact: true }).waitFor();
  await changeDecimal(page, `Precio de ${equipment}`, '25');
  await part(page, 'APU A').getByText('738.84', { exact: true }).waitFor();
  await part(page, 'APU B').getByText('123.14', { exact: true }).first().waitFor();
  await part(page, 'APU C').getByText('128.22', { exact: true }).first().waitFor();
}

async function inspectApu(page) {
  await action(page, 'Precio unitario de APU C').dblclick();
  const inspection = page.getByRole('dialog', { name: 'Análisis de costos' });
  await apuTable(inspection).getByText(equipment, { exact: true }).waitFor();
  await action(inspection, 'Insertar insumo').click();
  const picker = page.getByRole('dialog', { name: 'Insertar insumo' });
  await verifyEquipmentUsage(picker, '16.00', '400.00');
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  await action(inspection, 'Cerrar análisis').click();
}

async function verifyCancel(page) {
  const picker = await pickAnalysis(page, '＋ Partida');
  const available = picker.getByRole('table', { name: 'Análisis disponibles' });
  const original = available.getByRole('row').filter({ hasText: 'APU A' });
  const code = await original.getByRole('cell').first().innerText();
  await field(picker, 'Código').fill(code);
  assert.equal(await available.locator('tbody').getByRole('row').count(), 1);
  await prepareAnalysis(page, picker, 'Análisis conservado', { verifyUnitLookup: true });
  await action(picker, 'Cancelar').click();
  assert(await action(page, 'Guardar').isDisabled());
  const reopened = await pickAnalysis(page, '＋ Partida');
  assert.equal(await field(reopened, 'Código').inputValue(), code);
  await field(reopened, 'Código').clear();
  await field(reopened, 'Descripción').fill('Análisis conservado');
  await action(reopened, 'Análisis conservado').waitFor();
  await action(reopened, 'Cancelar').click();
}

async function verifyBulkInsertion(page) {
  await part(page, 'APU B').click();
  const picker = await pickAnalysis(page, '＋ Partida');
  await field(picker, 'Código').clear();
  await field(picker, 'Insertar varias partidas sin cerrar esta ventana').check();
  await field(picker, 'Rendimiento').fill('4');
  await selectAnalysis(picker, 'APU A');
  await action(picker, 'Insertar Antes De…').click();
  await picker.waitFor();
  await selectAnalysis(picker, 'APU C');
  await action(picker, 'Aceptar').click();
  await picker.waitFor();
  await action(picker, 'Cancelar').click();
  const codes = (await budgetTable(page).locator('tbody tr:not(.spacer) td:first-child').allTextContents())
    .map((code) => code.trim());
  assert.equal(codes.length, 5);
  assert(codes.indexOf('04') < codes.indexOf('02'));
  assert.deepEqual(codes.filter((code) => ['01', '02', '03'].includes(code)), ['01', '02', '03']);
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-apu-'));
  const desktop = await openDesktop(directory);
  const workName = 'Verificación del APU de PowerCost';
  let budgetBeforeUnitEdit;
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 960, height: 620 });
    await action(page, 'Nueva obra').first().click();
    const dialog = page.getByRole('dialog', { name: 'Nueva obra' });
    await field(dialog, 'Nombre de la obra').fill(workName);
    await action(dialog, 'Aplicar').click();
    await prepareResources(page);
    await action(page, 'Subpresupuesto').click();
    await createPart(page, 'APU A', '0');
    await editMeasurement(page);
    await insertResources(page);
    await verifyIncomplete(page, directory);
    await verifyUnlinkedPreview(page);
    await verifySharing(page);
    await inspectApu(page);
    const separator = page.getByRole('separator', { name: 'Ajustar altura del presupuesto y el detalle' });
    const original = await separator.getAttribute('aria-valuenow');
    await separator.press('ArrowUp');
    assert.notEqual(await separator.getAttribute('aria-valuenow'), original);
    assert((await budgetTable(page).boundingBox()).y < (await apuTable(page).boundingBox()).y);
    await action(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.').waitFor();
    await verifyCancel(page);
    await part(page, 'APU C').getByText('128.22', { exact: true }).first().waitFor();
    await page.screenshot({ path: join(directory, 'apu-960.png') });
    await verifyWorkCopy(page, workName);
    budgetBeforeUnitEdit = await stageAnalysisUnitEdit(page, workName);
  } finally {
    await desktop.close();
  }
  const reopened = await openDesktop(directory);
  try {
    await action(reopened.page, 'Subpresupuesto').click();
    await part(reopened.page, 'APU A').getByText('738.84', { exact: true }).waitFor();
    await part(reopened.page, 'APU C').getByText('128.22', { exact: true }).first().waitFor();
    await apuTable(reopened.page).getByText(equipment, { exact: true }).waitFor();
    await verifyRecalculatedAnalysisUnits(reopened.page, workName, budgetBeforeUnitEdit);
    await verifyBulkInsertion(reopened.page);
  } finally {
    await reopened.close();
  }
  console.log(`APU de PowerCost verificado en Tauri/SQLite a 960 × 620. Archivos de prueba: ${directory}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
