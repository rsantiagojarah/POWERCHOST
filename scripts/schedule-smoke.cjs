const assert = require('node:assert/strict');
const { mkdtemp, readFile, realpath } = require('node:fs/promises');
const { dirname, basename, join, resolve } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seed } = require('./formula-smoke.cjs');
const { checkCalendarFiles, checkInvalidation } = require('./schedule-checks.cjs');

const budgetId = 'demo-budget';
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });
const timing = page => page.getByRole('table', { name: 'Tiempos y fechas de las partidas' });
const task = page => timing(page).getByRole('row', { name: /Cartel sintético/ });

async function prepare(page) {
  assert.match(page.url(), /^https?:\/\/tauri\.localhost\//);
  const html = await readFile('ui/dist/index.html', 'utf8');
  assert(html.includes(await page.locator('script[type="module"]').first().getAttribute('src')));
  await seed(page);
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const project = data.projects[0];
    if (project.id !== 'demo' || project.budgets[0].id !== 'demo-budget' || data.projects.length !== 1) {
      throw Error('Se requiere el presupuesto sintético aislado.');
    }
    project.name = 'Obra sintética de programación';
    const budget = project.budgets[0];
    budget.name = 'Presupuesto sintético de programación';
    budget.sub_budgets = budget.sub_budgets.slice(0, 1);
    const node = budget.sub_budgets[0].nodes[0];
    Object.assign(node, { name: 'Cartel sintético', quantity: '2' });
    budget.analyses[0].productivity = '0.038';
    data.resources[0].kind = 'labor';
    data.resources[0].unit = 'hh';
    await invoke('save_workspace', { data, expected_revision: revision });
  });
  await page.reload();
}

async function enter(page) {
  await page.setViewportSize({ width: 1320, height: 850 });
  await button(page, 'Programación').click();
  await timing(page).waitFor();
}

async function changeCrews(page, value, expected) {
  const input = timing(page).getByLabel('Nc 01', { exact: true });
  await input.fill(value);
  await input.press('Enter');
  await text(task(page), expected).waitFor();
  assert.equal(await input.inputValue(), value);
}

async function verifyTimesAndSettings(page) {
  await enter(page);
  await text(task(page), '53').waitFor();
  assert.match(await task(page).getByRole('cell').nth(5).innerText(), /^52\.6316/);
  await changeCrews(page, '2', '27');
  await changeCrews(page, '3', '18');
  await button(page, 'Cal. Valorizado').click();
  await text(page.getByRole('alert'), 'Debe obtener fechas primero.').waitFor();

  const config = dialog(page, 'Períodos para calendarios');
  await button(page, 'Config. Calend.').click();
  await config.getByRole('radio', { name: 'Fin de cada mes', exact: true }).check();
  await button(config, 'Cancelar').click();
  await button(page, 'Config. Calend.').click();
  assert.equal(await config.getByRole('radio', { name: 'Períodos de', exact: true }).isChecked(), true);
  await config.getByRole('radio', { name: 'Fin de cada mes', exact: true }).check();
  await button(config, 'Aceptar').click();
  await config.waitFor({ state: 'hidden' });

  await button(page, 'Imprimir tiempos programación').click();
  const preview = dialog(page, 'Tiempos para programación');
  await text(preview, 'Obra sintética de programación').waitFor();
  await text(preview.getByRole('table').getByRole('row', { name: /Cartel sintético/ }), '18').waitFor();
  await page.evaluate(() => { window.print = () => { document.body.dataset.schedulePrintCalled = 'true'; }; });
  await button(preview, 'Imprimir').click();
  await page.locator('body[data-schedule-print-called=true]').waitFor();
  await button(preview, 'Cerrar').click();

  return page.evaluate(async budgetId => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const plan = await invoke('load_plan', { budget_id: budgetId, expected_revision: revision });
    const budget = data.projects[0].budgets[0];
    return { workday_hours: budget.workday_hours,
      items: plan.times.map(({ id, quantity, productivity }) => ({ id, quantity, productivity })) };
  }, budgetId);
}

async function seedDates(directory, basis) {
  const target = await realpath(resolve('target'));
  const folder = await realpath(directory);
  const databasePath = await realpath(join(folder, 'powerchost.sqlite3'));
  assert.equal(dirname(folder), target);
  assert.match(basename(folder), /^qa-programacion-[a-z0-9]+$/i);
  assert.equal(dirname(databasePath), folder);
  assert.match(await readFile(join(folder, '.powerchost-test-session'), 'utf8'), /^[\da-f-]{36}$/i);
  assert.deepEqual(basis.items.map(item => item.id), ['node0']);
  const database = new DatabaseSync(databasePath);
  try {
    const record = database.prepare('SELECT payload FROM budget_extensions WHERE budget_id = ? AND feature = ?')
      .get(budgetId, 'programacion');
    assert(record, 'La programación de la base de prueba debe existir.');
    const old = JSON.parse(record.payload);
    assert.deepEqual(old.extra.preferences.crews, { node0: 3 });
    assert.equal(old.extra.preferences.settings.mode, 'month');
    assert.equal(old.schedule, null);
    const dates = ['2026-01-01', '2026-01-30', '2026-03-01', '2026-03-11'];
    const payload = {
      ...old, basis,
      extra: { ...old.extra, linked_crews: old.extra.preferences.crews, horizon: [dates[0], dates.at(-1)] },
      schedule: { budget_id: budgetId, tasks: [{
        node_id: 'node0', start: dates[0], finish: dates.at(-1), duration_minutes: 1920,
        days: dates.map(date => ({ date, minutes: 480 })),
      }] },
    };
    const result = database.prepare(`UPDATE budget_extensions SET version = version + 1, payload = ?
      WHERE budget_id = ? AND feature = ?`).run(JSON.stringify(payload), budgetId, 'programacion');
    assert.equal(result.changes, 1);
  } finally {
    database.close();
  }
}

async function addSeries(curve, name, reference) {
  await button(curve, 'Agregar serie programada').click();
  const form = curve.getByRole('group', { name: 'Serie programada', exact: true });
  await form.getByLabel('Nombre', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: /Referencia de corte/ }).selectOption(reference);
  await button(form, 'Guardar').click();
  await form.waitFor({ state: 'hidden' });
}

async function verifyCalendarsAndCurves(page, directory) {
  await enter(page);
  await checkCalendarFiles(page, directory);
  assert.equal(await timing(page).getByLabel('Nc 01', { exact: true }).inputValue(), '3');
  await text(task(page), '18').waitFor();
  await text(task(page), '01/01/2026').waitFor();
  await text(task(page), '4').waitFor();
  await page.screenshot({ path: join(directory, 'tiempos.png') });
  await button(page, 'Config. Calend.').click();
  const config = dialog(page, 'Períodos para calendarios');
  assert.equal(await config.getByRole('radio', { name: 'Fin de cada mes', exact: true }).isChecked(), true);
  await page.screenshot({ path: join(directory, 'periodos.png') });
  await config.getByLabel('Nueva fecha de corte').fill('2026-04-01');
  await button(config, 'Agregar fecha').click();
  await button(config, 'Aceptar').click();
  await config.getByRole('alert').filter({ hasText: 'dentro del cronograma' }).waitFor();
  await button(config, 'Cancelar').click();
  await button(page, 'Cal. Valorizado').click();
  const calendar = dialog(page, 'Calendario valorizado de avance de obra');
  await calendar.getByRole('columnheader', { name: /01\/01\/2026 – 31\/01\/2026/ }).waitFor();
  await button(calendar, 'Vista previa de impresión').click();
  assert.equal(await calendar.getAttribute('data-preview'), 'true');
  await button(calendar, 'Volver').click();
  await button(calendar, 'Cerrar').click();
  for (const label of ['Cal. HH', 'Cal. Insumos', 'Cal. Ins. x Cant.', 'Calend. Mixto']) {
    await button(page, label).click();
    const table = page.getByRole('dialog').getByRole('table');
    await table.getByRole('columnheader', { name: /01\/01\/2026 – 31\/01\/2026/ }).waitFor();
    await button(page.getByRole('dialog'), 'Cerrar').click();
  }

  await button(page, 'Curva S').click();
  const curve = dialog(page, 'Curva S valorizada');
  await curve.getByRole('img', { name: 'Curva S del porcentaje acumulado por fecha de corte' }).waitFor();
  const select = curve.locator('.schedule-output-toolbar select');
  assert.equal(await select.locator('option:checked').textContent(), 'Programada · Fin de mes');
  await select.selectOption({ label: 'Programada · 30 días' });
  const cuts = curve.getByRole('table', { name: 'Acumulados por fecha de corte' });
  await cuts.getByRole('row', { name: /01\/01\/2026 · Inicio.*0\.00 %/ }).waitFor();
  await cuts.getByRole('row', { name: /30\/01\/2026.*50\.00 %/ }).waitFor();
  await cuts.getByRole('row', { name: /11\/03\/2026.*100\.00 %/ }).waitFor();
  await page.screenshot({ path: join(directory, 'curva.png') });

  await button(curve, 'Nueva presentación').click();
  const presentation = curve.getByRole('group', { name: 'Presentación', exact: true });
  await presentation.getByLabel('Nombre', { exact: true }).fill('Comparación de cortes');
  await button(presentation, 'Guardar').click();
  await text(curve, 'Agrega una serie programada a esta presentación.').waitFor();
  await addSeries(curve, 'Mensual', 'month');
  await addSeries(curve, 'Treinta días', 'theory');
  await cuts.getByRole('columnheader', { name: 'Mensual Fin de mes' }).waitFor();
  await cuts.getByRole('columnheader', { name: 'Treinta días Cada 30 días' }).waitFor();
  const jan30 = cuts.getByRole('row', { name: /30\/01\/2026/ });
  assert.deepEqual(await jan30.getByRole('cell').allTextContents(), ['—', '—', '50.00 %', '100,000.00']);
  await button(curve, 'Subir presentación').click();
  await select.locator('option').nth(1).filter({ hasText: 'Comparación de cortes' }).waitFor({ state: 'attached' });
  await button(curve, 'Subir presentación').click();
  await select.locator('option').first()
    .filter({ hasText: 'Comparación de cortes' }).waitFor({ state: 'attached' });
  await button(curve, 'Cerrar').click();
}

async function verifyPresentationPersistence(page) {
  await enter(page);
  await button(page, 'Curva S').click();
  const curve = dialog(page, 'Curva S valorizada');
  await curve.waitFor();
  const select = curve.locator('.schedule-output-toolbar select');
  const labels = await select.locator('option').allTextContents();
  assert.deepEqual(labels, ['Comparación de cortes', 'Programada · Fin de mes', 'Programada · 30 días']);
  await select.selectOption({ label: 'Comparación de cortes' });
  await curve.getByRole('columnheader', { name: 'Treinta días Cada 30 días' }).waitFor();
  await button(curve, 'Quitar serie Treinta días').click();
  await button(curve, 'Eliminar').click();
  await curve.getByRole('columnheader', { name: 'Treinta días Cada 30 días' }).waitFor({ state: 'hidden' });
  await button(curve, 'Cerrar').click();
  await button(page, 'Curva S - HH').click();
  const hh = dialog(page, 'Curva S de horas-hombre');
  const hhSelect = hh.locator('.schedule-output-toolbar select');
  await hhSelect.waitFor();
  assert.deepEqual(await hhSelect.locator('option').allTextContents(), ['Programada · Fin de mes', 'Programada · 30 días']);
  await button(hh, 'Cerrar').click();
  await checkInvalidation(page);
}

async function inDesktop(directory, exercise) {
  const app = await openDesktop(directory);
  try {
    return await exercise(app.page, directory);
  } catch (error) {
    console.error((await app.page.locator('body').innerText()).slice(-1400));
    await app.page.screenshot({ path: join(directory, 'error.png') });
    throw error;
  } finally {
    await app.close();
  }
}

async function main() {
  const directory = await mkdtemp(resolve('target', 'qa-programacion-'));
  console.log(`Sesión aislada de programación en ${directory}`);
  const basis = await inDesktop(directory, async page => {
    await prepare(page);
    return verifyTimesAndSettings(page);
  });
  await seedDates(directory, basis);
  await inDesktop(directory, verifyCalendarsAndCurves);
  await inDesktop(directory, verifyPresentationPersistence);
  console.log('Cuadrillas, períodos, impresión, calendarios y curvas verificados con datos sintéticos.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
