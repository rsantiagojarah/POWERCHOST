const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const { pickAnalysis, selectAnalysis } = require('./part-picker-smoke.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
const rootName = 'OBRAS PRELIMINARES';
const subName = 'TRABAJOS PREVIOS';
const nestedName = 'PREPARACIÓN DEL TERRENO';

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/subtitulos-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 960, height: 620 });
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      saved.data.projects[0].budgets[0].sub_budgets[0].nodes = [];
      await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
    });
    await page.reload();
    const before = await snapshot(page);
    await button(page, 'Subpresupuesto').click();
    assert(await button(page, '＋ Subtítulo').isDisabled(), 'Hace falta seleccionar un título superior');
    await button(page, '＋ Título').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de títulos', exact: true });
    await button(picker, 'Cancelar').click();
    assert(await button(page, 'Guardar').isDisabled(), 'Cancelar no crea un título');
    async function add(subtitle, name, expectedParent) {
      await button(page, subtitle ? '＋ Subtítulo' : '＋ Título').click();
      await button(picker, 'Escribir').click();
      const form = page.getByRole('dialog', { name: subtitle ? 'Agregar subtítulo' : 'Agregar título', exact: true });
      const parent = form.getByLabel('Título superior', { exact: true });
      if (expectedParent) assert((await parent.locator('option:checked').innerText()).includes(expectedParent));
      else assert.equal(await parent.inputValue(), '');
      await form.getByLabel('Descripción', { exact: true }).fill(name);
      await button(form, 'Aplicar').click();
      await form.waitFor({ state: 'hidden' });
    }
    const table = page.getByRole('table', { name: 'Partidas del presupuesto' });
    const row = name => table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
    await add(false, rootName);
    await button(page, '＋ Subtítulo').click();
    await button(picker, 'Escribir').click();
    const canceled = page.getByRole('dialog', { name: 'Agregar subtítulo', exact: true });
    await canceled.getByLabel('Descripción', { exact: true }).fill('Subtítulo cancelado');
    await button(canceled, 'Cancelar').click();
    assert.equal(await row('Subtítulo cancelado').count(), 0);
    await button(picker, 'Cancelar').click();
    await add(true, subName, rootName);
    await button(table, `Contraer ${rootName}`).click();
    await add(true, nestedName, subName);
    await row(nestedName).waitFor();
    assert.equal(await button(table, `Contraer ${rootName}`).getAttribute('aria-expanded'), 'true', 'Se revela el subtítulo nuevo bajo un título contraído');
    const analysisPicker = await pickAnalysis(page, '＋ Partida');
    await selectAnalysis(analysisPicker, 'Análisis A');
    await button(analysisPicker, 'Aceptar').click();
    await changeDecimal(page, 'Metrado de Análisis A', '2');
    await add(true, 'OTROS TRABAJOS', nestedName);
    await row(rootName).getByText(rootName, { exact: true }).click();
    await add(false, 'MOVIMIENTO DE TIERRAS');
    for (const name of [rootName, subName, nestedName]) await row(name).getByRole('cell').last().getByText('20.00', { exact: true }).waitFor();
    const indents = await Promise.all([rootName, subName, nestedName, 'Análisis A'].map(name =>
      row(name).locator('.tree-label').evaluate(element => parseFloat(element.style.paddingLeft))));
    assert.deepEqual(indents, [0, 18, 36, 54]);
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page);
    const nodes = saved.data.projects[0].budgets[0].sub_budgets[0].nodes;
    const find = name => nodes.find(node => node.name === name);
    assert.deepEqual([rootName, subName, nestedName, 'Análisis A', 'OTROS TRABAJOS', 'MOVIMIENTO DE TIERRAS'].map(name =>
      find(name).code), ['01', '01.01', '01.01.01', '01.01.01.01', '01.01.01.02', '02']);
    assert.equal(find(subName).parent_id, find(rootName).id);
    assert.equal(find(nestedName).parent_id, find(subName).id);
    assert.equal(find('Análisis A').parent_id, find(nestedName).id);
    assert.equal(find('OTROS TRABAJOS').parent_id, find(nestedName).id);
    assert.deepEqual(saved.data.projects[0].budgets[1], before.data.projects[0].budgets[1]);
    await page.screenshot({ path: join(directory, 'subtitulos-960.png') });
    await page.reload();
    assert.deepEqual(await snapshot(page), saved, 'Guardar y reabrir conserva la jerarquía');
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    for (const name of ['＋ Título', '＋ Subtítulo', '＋ Partida']) assert(await button(page, name).isDisabled());
    assert.deepEqual(await snapshot(page), saved);
    console.log(`Subtítulos, niveles, partidas, totales y persistencia verificados. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
