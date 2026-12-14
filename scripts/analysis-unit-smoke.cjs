const assert = require('node:assert/strict');
const { pickAnalysis, selectAnalysis } = require('./part-picker-smoke.cjs');
const { findUnit } = require('./unit-picker-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const field = (scope, name) => scope.getByLabel(name, { exact: true });
const row = (table, name) => table.getByRole('row').filter({ hasText: name });
const analyses = (picker) => picker.getByRole('table', { name: 'Análisis disponibles' });
const budgetGrid = (page) => page.getByRole('table', { name: 'Partidas del presupuesto' });
const part = (page, name) => row(budgetGrid(page), name);

const cases = [
  { name: 'APU A', quantity: '6', unitPrice: '123.14', partial: '738.84' },
  { name: 'APU B', quantity: '1', unitPrice: '123.14', partial: '123.14' },
  { name: 'APU C', quantity: '1', unitPrice: '128.22', partial: '128.22' },
];

async function verifyEditedUnit(page, picker, previousUnit, nextUnit, { cancel = false, lookup = false } = {}) {
  await button(picker, 'Editar Datos').click();
  const editor = page.getByRole('dialog', { name: 'Editar datos del análisis', exact: true });
  const unit = field(editor, 'Unidad');
  assert.equal(await field(editor, 'Nombre del análisis').inputValue(), 'APU A');
  assert.equal(await unit.inputValue(), previousUnit);
  if (lookup) {
    const choice = await findUnit(page, editor, nextUnit);
    await choice.entry.dblclick();
  } else {
    await unit.fill(nextUnit);
  }
  assert.equal(await unit.inputValue(), nextUnit);
  await button(editor, cancel ? 'Cancelar' : 'Aceptar').click();
  await editor.waitFor({ state: 'hidden' });
}

async function editSharedUnit(page, previousUnit, nextUnit, verifyCancel = false) {
  const picker = await pickAnalysis(page, '＋ Partida');
  await selectAnalysis(picker, 'APU A');
  const source = row(analyses(picker), 'APU A').filter({
    has: page.getByRole('button', { name: 'APU A', exact: true, pressed: true }),
  });
  const code = (await source.getByRole('cell').first().innerText()).trim();
  assert(code);
  const codeField = field(picker, 'Código');
  await codeField.fill(code);

  if (verifyCancel) {
    await verifyEditedUnit(page, picker, previousUnit, nextUnit, { cancel: true, lookup: true });
    await source.getByRole('cell', { name: previousUnit, exact: true }).waitFor();
    assert.equal(await codeField.inputValue(), code);
  }

  await verifyEditedUnit(page, picker, previousUnit, nextUnit, { lookup: verifyCancel });
  await source.getByRole('cell', { name: nextUnit, exact: true }).waitFor();
  await source.getByRole('cell', { name: code, exact: true }).waitFor();
  assert.equal(await codeField.inputValue(), '');
  await button(picker, 'Cancelar').click();
  await picker.waitFor({ state: 'hidden' });
}

async function verifyBudgetView(page, analysisUnit, linkedUnit) {
  for (const item of cases) {
    const current = part(page, item.name);
    const unit = item.name === 'APU C' ? 'm²' : linkedUnit;
    await current.getByRole('cell', { name: unit, exact: true }).waitFor();
    const cells = current.getByRole('cell');
    await cells.last().filter({ hasText: item.partial }).waitFor();
    assert.deepEqual((await cells.allInnerTexts()).slice(2).map((value) => value.trim()),
      [unit, item.quantity, item.unitPrice, item.partial]);
  }

  await part(page, 'APU A').click();
  await page.getByText(`APU A · ${analysisUnit}`, { exact: true }).waitFor();
  await page.getByText('Compartido por 2 partidas', { exact: true }).waitFor();
  await button(page, 'Planilla de metrados').click();
  const planilla = page.getByRole('table', { name: 'Planilla de metrados' });
  assert.equal((await button(planilla, 'Largo de Detalle de referencia').innerText()).trim(), '3');
  assert.equal((await button(planilla, 'Ancho de Detalle de referencia').innerText()).trim(), '2');
  assert.equal((await button(planilla, 'Alto de Detalle de referencia').innerText()).trim(), '—');
  await page.getByText(`6 ${linkedUnit}`, { exact: true }).waitFor();
  await button(page, 'Análisis de costos').click();

  const exportAction = button(page, 'Exportar Excel');
  const exportState = analysisUnit === linkedUnit ? 'enabled' : 'disabled';
  await exportAction.and(page.locator(`button:${exportState}`)).waitFor();
}

async function readBudget(page, projectName) {
  const { data } = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
  const project = data.projects.find((item) => item.name === projectName);
  assert(project, `Falta la obra de prueba «${projectName}» en SQLite.`);
  return project.budgets[0];
}

async function save(page) {
  await button(page, 'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
}

function expectedBudget(baseline, analysisUnit, linkedUnit) {
  const budget = structuredClone(baseline);
  const items = budget.sub_budgets.flatMap((sub) => sub.nodes.filter((node) => node.kind === 'item'));
  assert.equal(items.length, 3);
  const [a, b, c] = cases.map(({ name }) => items.find((item) => item.name === name));
  assert(a.analysis_id);
  assert.equal(a.analysis_id, b.analysis_id);
  assert.notEqual(a.analysis_id, c.analysis_id);
  const analysis = budget.analyses.find((item) => item.id === a.analysis_id);
  analysis.unit = analysisUnit;
  a.unit = linkedUnit;
  b.unit = linkedUnit;
  return budget;
}

async function stageAnalysisUnitEdit(page, projectName) {
  await button(page, 'Principal').click();
  await button(page, projectName).click();
  await button(page, `Abrir presupuesto de ${projectName}`).click();
  const baseline = await readBudget(page, projectName);
  await editSharedUnit(page, 'm²', 'M3', true);
  await verifyBudgetView(page, 'M3', 'm²');
  assert(await button(page, 'Duplicar APU').isDisabled());
  await save(page);
  assert.deepEqual(await readBudget(page, projectName), expectedBudget(baseline, 'M3', 'm²'));
  return baseline;
}

async function verifyPasteAfterRecalculation(page, projectName, baseline) {
  const source = baseline.sub_budgets.flatMap((sub) => sub.nodes).find((node) => node.name === 'APU A');
  const rowTools = page.getByRole('complementary', { name: 'Acciones con filas' });
  await button(rowTools, 'Pegar').click();

  const pasted = part(page, 'APU A').and(page.locator('tr[aria-current="true"]'))
    .filter({ hasNot: page.getByRole('cell', { name: source.code, exact: true }) });
  await pasted.getByRole('cell', { name: 'M3', exact: true }).waitFor();
  const cells = pasted.getByRole('cell');
  await cells.last().filter({ hasText: '738.84' }).waitFor();
  assert.deepEqual((await cells.allInnerTexts()).slice(2).map((value) => value.trim()),
    ['M3', '6', '123.14', '738.84']);
  const code = (await cells.first().innerText()).trim();
  await save(page);
  const budget = await readBudget(page, projectName);
  const copy = budget.sub_budgets.flatMap((sub) => sub.nodes).find((node) => node.code === code);
  assert(copy);
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.analysis_id, source.analysis_id);
  assert.equal(copy.quantity, source.quantity);
  assert.equal(copy.unit, 'M3');

  await button(page.getByRole('complementary', { name: 'Inserción de filas' }), 'Quitar').click();
  const confirm = page.getByRole('dialog', { name: 'Quitar del presupuesto', exact: true });
  await button(confirm, 'Quitar').click();
  await budgetGrid(page).getByRole('cell', { name: code, exact: true }).waitFor({ state: 'hidden' });
}

async function verifyRecalculatedAnalysisUnits(page, projectName, baseline) {
  assert.deepEqual(await readBudget(page, projectName), expectedBudget(baseline, 'M3', 'm²'));
  await verifyBudgetView(page, 'M3', 'm²');
  await button(page.getByRole('complementary', { name: 'Acciones con filas' }), 'Copiar').click();
  await page.keyboard.press('F5');
  await verifyBudgetView(page, 'M3', 'M3');
  assert(await button(page, 'Duplicar APU').isEnabled());
  await verifyPasteAfterRecalculation(page, projectName, baseline);
  await save(page);
  assert.deepEqual(await readBudget(page, projectName), expectedBudget(baseline, 'M3', 'M3'));
  await button(page, 'Volver a abrir').click();
  await page.getByText('Base local · SQLite', { exact: true }).waitFor();
  await verifyBudgetView(page, 'M3', 'M3');

  await editSharedUnit(page, 'M3', 'm²');
  await verifyBudgetView(page, 'm²', 'M3');
  await button(page, 'Recalcular todo').click();
  await verifyBudgetView(page, 'm²', 'm²');
  await save(page);
  assert.deepEqual(await readBudget(page, projectName), baseline);
}

module.exports = { stageAnalysisUnitEdit, verifyRecalculatedAnalysisUnits };
