const assert = require('node:assert/strict');
const { changeDecimal } = require('./inline-edit.cjs');
const { findUnit } = require('./unit-picker-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function pickAnalysis(page, trigger) {
  await button(page, trigger).click();
  const picker = page.getByRole('dialog', { name: 'Buscador de análisis de costos' });
  await picker.waitFor();
  return picker;
}

async function selectAnalysis(picker, name) {
  await picker.getByLabel('Descripción', { exact: true }).fill(name);
  const table = picker.getByRole('table', { name: 'Análisis disponibles' });
  const current = button(table.locator('[data-current-revision]'), name);
  await (await current.count() ? current : button(table, name)).click();
}

async function verifyAnalysisUnitLookup(page, form) {
  const field = form.getByLabel('Unidad', { exact: true });
  assert.equal(await field.inputValue(), 'm²');
  const cancel = await findUnit(page, form, 'HM');
  await cancel.entry.click();
  await button(cancel.picker, 'Cancelar').click();
  assert.equal(await field.inputValue(), 'm²');

  const escape = await findUnit(page, form, 'HM');
  await page.keyboard.press('Escape');
  await escape.picker.waitFor({ state: 'hidden' });
  assert.equal(await field.inputValue(), 'm²');

  const machineHour = await findUnit(page, form, 'HM');
  await button(machineHour.picker, 'Aceptar').click();
  assert.equal(await field.inputValue(), 'HM');

  const squareMeter = await findUnit(page, form, 'M2');
  await squareMeter.entry.dblclick();
  assert.equal(await field.inputValue(), 'm²');
}

async function prepareAnalysis(page, picker, name, { action = 'Nuevo', verifyUnitLookup = false } = {}) {
  await button(picker, action).click();
  const form = page.getByRole('dialog', { name: action === 'Nuevo' ? 'Nuevo análisis' : 'Duplicar análisis' });
  await form.getByLabel('Nombre del análisis', { exact: true }).fill(name);
  if (action === 'Nuevo') await form.getByLabel('Unidad', { exact: true }).fill('m²');
  if (verifyUnitLookup) await verifyAnalysisUnitLookup(page, form);
  await button(form, 'Aceptar').click();
  await button(picker.getByRole('table', { name: 'Análisis disponibles' }), name).waitFor();
}

async function createPart(page, name, quantity, cloneFrom) {
  const picker = await pickAnalysis(page, '＋ Partida');
  if (cloneFrom) await selectAnalysis(picker, cloneFrom);
  await prepareAnalysis(page, picker, name, { action: cloneFrom ? 'Duplicar' : 'Nuevo' });
  await button(picker, 'Aceptar').click();
  if (quantity !== undefined) await changeDecimal(page, `Metrado de ${name}`, quantity);
}

module.exports = { pickAnalysis, selectAnalysis, prepareAnalysis, createPart };
