const assert = require('node:assert/strict');
const { findUnit } = require('./unit-picker-smoke.cjs');

const material = 'Alambre negro N°8';
const labor = 'Operario';
const equipment = 'Equipo de prueba';
const referenceEquipment = 'Compactador vibratorio tipo plancha';

const action = (scope, name) => scope.getByRole('button', { name, exact: true });
const field = (scope, name) => scope.getByLabel(name, { exact: true });
const apuTable = (scope) => scope.getByRole('table', { name: 'Insumos del análisis de precios unitarios' });

async function fillResource(dialog, { name, index, identifier, unit, kind }) {
  await field(dialog, 'Descripción').fill(name);
  await field(dialog, 'Unidad').fill(unit);
  await field(dialog, 'Tipo').selectOption(kind);
  await field(dialog, 'Índice unificado').fill(index);
  await field(dialog, 'Id').fill(identifier);
}

async function createResource(page, resource, price) {
  await action(page, 'Nuevo insumo').click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo insumo' });
  await fillResource(dialog, resource);
  await action(dialog, 'Aplicar').click();
  await page.getByRole('table', { name: 'Catálogo de insumos y precios' }).getByRole('row', { name: new RegExp(resource.name) }).getByRole('cell').nth(6).dblclick();
  const pricing = page.getByRole('dialog', { name: 'Precio del insumo' });
  await field(pricing, 'Precio (PEN)').fill(price);
  await action(pricing, 'Aplicar').click();
}

async function verifyCodeColumns(table, name, index, identifier) {
  await table.getByRole('columnheader', { name: 'IU', exact: true }).waitFor();
  await table.getByRole('columnheader', { name: 'Id', exact: true }).waitFor();
  const row = table.getByRole('row').filter({ hasText: name });
  await row.getByRole('cell', { name: index, exact: true }).waitFor();
  await row.getByRole('cell', { name: identifier, exact: true }).waitFor();
}

async function verifyEquipmentUsage(picker, quantity, partial) {
  const table = picker.getByRole('table', { name: 'Resultados de insumos' });
  await verifyCodeColumns(table, equipment, '48', '00001');
  const headers = (await table.getByRole('columnheader').allTextContents()).map((label) => label.trim());
  const row = table.getByRole('row').filter({ hasText: equipment });
  for (const [label, expected] of [['Cantidad', quantity], ['Parcial (PEN)', partial]]) {
    const index = headers.indexOf(label);
    assert(index >= 0, `Falta la columna «${label}» en el buscador de insumos.`);
    await row.getByRole('cell').nth(index).filter({ hasText: expected }).waitFor();
    assert.equal((await row.getByRole('cell').nth(index).innerText()).trim(), expected);
  }
}

async function verifyInvalidIdentifiers(page) {
  const name = 'Insumo con código inválido';
  await action(page, 'Nuevo insumo').click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo insumo' });
  await fillResource(dialog, { name, index: '47', identifier: '123456', unit: 'HH', kind: 'labor' });
  const alert = dialog.getByRole('alert');
  await action(dialog, 'Aplicar').click();
  await alert.filter({ hasText: 'El Id debe tener entre 1 y 5 dígitos y ser mayor a cero.' }).waitFor();
  await field(dialog, 'Id').fill('7');
  await action(dialog, 'Aplicar').click();
  await alert.filter({ hasText: 'Ya existe un insumo con ese código.' }).waitFor();
  await action(dialog, 'Cancelar').click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.getByText(name, { exact: true }).count(), 0);
}

async function prepareResources(page) {
  await action(page, 'Subpresupuesto').click();
  await action(page, 'Insumos').click();
  await createResource(page, { name: material, index: '2', identifier: '18', unit: 'KG', kind: 'material' }, '5,08');
  await createResource(page, { name: labor, index: '47', identifier: '7', unit: 'HH', kind: 'labor' }, '28,95');
  await createResource(page, { name: referenceEquipment, index: '48', identifier: '08682', unit: 'HM', kind: 'equipment' }, '25');
  await verifyInvalidIdentifiers(page);
  const catalog = page.getByRole('table', { name: 'Catálogo de insumos y precios' });
  await verifyCodeColumns(catalog, material, '02', '00018');
  await verifyCodeColumns(catalog, labor, '47', '00007');
  await verifyCodeColumns(catalog, referenceEquipment, '48', '08682');
}

async function insertResources(page) {
  await action(page, 'Insertar insumo').click();
  const picker = page.getByRole('dialog', { name: 'Insertar insumo' });
  const results = picker.getByRole('table', { name: 'Resultados de insumos' });
  const preview = picker.getByRole('region', { name: 'Vista previa del análisis de costos' });
  await field(picker, 'Índice unificado').fill('02');
  await field(picker, 'Unidad').fill('kg');
  assert.equal(await action(picker, labor).count(), 0);
  await action(picker, material).waitFor();
  await field(picker, 'Índice unificado').clear();
  await field(picker, 'Unidad').clear();
  for (const query of ['08682', '48-08682']) {
    await field(picker, 'Id').fill(query);
    await verifyCodeColumns(results, referenceEquipment, '48', '08682');
    assert.equal(await action(results, labor).count(), 0);
  }
  for (const [code, name] of [['02-00018', material], ['47-00007', labor]]) {
    await field(picker, 'Id').fill(code);
    await action(results, name).click();
    await action(picker, 'Insertar insumo').click();
    await apuTable(preview).getByText(name, { exact: true }).waitFor();
    await apuTable(preview).getByRole('cell', { name: code, exact: true }).waitFor();
  }
  await page.keyboard.press('Control+n');
  const creation = page.getByRole('dialog', { name: 'Datos del insumo' });
  await fillResource(creation, { name: equipment, index: '48', identifier: '', unit: '', kind: 'equipment' });
  const machineHour = await findUnit(page, creation, 'HM', 'H');
  await machineHour.picker.getByLabel('Descripción', { exact: true }).fill('maquina');
  await machineHour.entry.dblclick();
  assert.equal(await field(creation, 'Unidad').inputValue(), 'HM');
  await action(creation, 'Crear e insertar').click();
  await apuTable(preview).getByText(equipment, { exact: true }).waitFor();
  await apuTable(preview).getByText('48-00001', { exact: true }).waitFor();
  await action(picker, 'Cerrar').click();
  await apuTable(page).getByText(equipment, { exact: true }).waitFor();
  await apuTable(page).getByRole('cell', { name: '48-00001', exact: true }).waitFor();
  assert.equal((await action(page, `Precio de ${equipment}`).innerText()).trim(), '???');
}

module.exports = { apuTable, equipment, insertResources, labor, material, prepareResources, verifyEquipmentUsage };
