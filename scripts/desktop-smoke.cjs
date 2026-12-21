const assert = require('node:assert/strict');
const { execFile, spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, readFile } = require('node:fs/promises');
const { createServer } = require('node:net');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { promisify } = require('node:util');
const { randomUUID } = require('node:crypto');
const { testExecutable, waitForTestSession } = require('./desktop-session.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const { createPart } = require('./part-picker-smoke.cjs');
const { chromium } = require(process.env.POWERCHOST_PLAYWRIGHT_MODULE || 'playwright');
async function freePort() {
  const server = createServer();
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
  const { port } = server.address();
  await new Promise((done, fail) => server.close((error) => error ? fail(error) : done()));
  return port;
}
async function openDesktop(directory) {
  const executable = testExecutable();
  const session = randomUUID();
  const port = await freePort();
  const child = spawn(executable, [], {
    windowsHide: true,
    env: {
      ...process.env,
      POWERCHOST_TEST_DATA_DIR: directory,
      POWERCHOST_TEST_SESSION: session,
      WEBVIEW2_USER_DATA_FOLDER: join(directory, 'webview'),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-address=127.0.0.1 --remote-debugging-port=${port}`,
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  let spawnError;
  child.stderr.on('data', (data) => { stderr += data; });
  child.once('error', (error) => { spawnError = error; });
  const endpoint = `http://127.0.0.1:${port}`;
  let browser;
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) throw Error(`PowerChost salió al iniciar: ${stderr}`);
      try {
        const response = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(500) });
        if (response.ok) break;
      } catch (error) {
        if (attempt === 79) throw Error(`WebView2 no respondió: ${error.message}. ${stderr}`);
      }
      await delay(250);
    }
    browser = await chromium.connectOverCDP(endpoint, { timeout: 10000 });
    const context = browser.contexts()[0];
    let page = context.pages()[0];
    if (!page) page = await context.waitForEvent('page', { timeout: 10000 });
    page.setDefaultTimeout(8000);
    await waitForTestSession(directory, session, () => child.exitCode === null && child.signalCode === null && !spawnError);
    await page.getByRole('navigation', { name: 'Vistas de trabajo' }).waitFor();
    return { page, pid: child.pid, close: async () => {
      await browser.close();
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
    } };
  } catch (error) {
    await browser?.close();
    if (child.exitCode === null && !spawnError) child.kill();
    throw error;
  }
}
async function enterBudget(page, directory) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');
  const fill = (label, value) => dialog.getByLabel(label, { exact: true }).fill(value);
  const apply = () => dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await button('Nueva obra').first().click();
  await fill('Nombre de la obra', 'Verificación de presupuesto');
  await apply();
  await button('Subpresupuesto').click();
  await button('Insumos').click();
  await button('Nuevo insumo').click();
  await fill('Id', '7');
  await fill('Descripción', 'Operario');
  await fill('Unidad', 'hh');
  await fill('Índice unificado', '47');
  await dialog.getByLabel('Tipo', { exact: true }).selectOption('labor');
  await apply();
  await page.getByRole('table', { name: 'Catálogo de insumos y precios' }).getByRole('row', { name: /Operario/ }).getByRole('cell').nth(6).dblclick();
  await fill('Precio (PEN)', '10,05');
  await apply();
  await button('Subpresupuesto').click();
  await button('＋ Título').click();
  await page.getByRole('dialog', { name: 'Buscador de títulos', exact: true }).getByRole('button', { name: 'Escribir', exact: true }).click();
  await page.getByRole('dialog', { name: 'Agregar título', exact: true }).getByLabel('Descripción', { exact: true }).fill('Movimiento de tierras');
  await apply();
  await createPart(page, 'Perfilado de talud', '241,96');
  await button('Rendimiento').click();
  const productivity = page.getByRole('textbox', { name: 'Rendimiento', exact: true });
  await productivity.fill('80');
  await productivity.press('Enter');
  await button('Insertar insumo').click();
  const picker = page.getByRole('dialog', { name: 'Insertar insumo' });
  await picker.getByRole('button', { name: 'Operario', exact: true }).click();
  await picker.getByRole('button', { name: 'Insertar insumo', exact: true }).click();
  await picker.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await changeDecimal(page, 'Cuadrilla de Operario', '10');

  const budget = page.getByRole('table', { name: 'Partidas del presupuesto' });
  const apu = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios' });
  await budget.getByRole('row', { name: /Perfilado de talud/ }).getByText('2,431.70', { exact: true }).waitFor();
  await apu.getByText('Operario', { exact: true }).waitFor();
  await apu.getByRole('cell', { name: '47-00007', exact: true }).waitFor();
  assert((await budget.boundingBox()).y < (await apu.boundingBox()).y);
  await button('Guardar').click();
  await page.getByText('Cambios guardados en SQLite.').waitFor();

  const path = join(directory, 'verificacion.xlsx');
  await page.evaluate(async (destination) => {
    const invoke = window.__TAURI__.core.invoke;
    const { data } = await invoke('load_workspace');
    await invoke('export_budget', { budget: data.projects[0].budgets[0], resources: data.resources, path: destination });
  }, path);
  const xlsx = await readFile(path);
  assert.equal(xlsx.subarray(0, 2).toString(), 'PK');
}
async function verifyProject(page, directory) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Programación').click();
  async function step(name, success) {
    const area = page.locator('.planning-page');
    await button(name).click();
    const outcome = area.getByText(success).or(area.getByRole('alert'));
    await outcome.waitFor({ timeout: 190000 });
    assert.match(await outcome.innerText(), success);
  }
  await step('Export. a Project', /Partidas exportadas a Microsoft Project/);
  await button('Obtener Fechas').click();
  await button('Aceptar fechas').waitFor({ timeout: 190000 });
  await step('Aceptar fechas', /Fechas de Microsoft Project guardadas/);
  const scheduled = page.getByRole('table', { name: 'Tiempos y fechas de las partidas' });
  await scheduled.getByRole('row', { name: /Perfilado de talud/ }).getByTitle(/1920 min/).waitFor();
  await button('Cal. Valorizado').click();
  const calendar = page.getByRole('dialog').getByRole('table', { name: /Calendario valorizado/i });
  await calendar.getByRole('row', { name: /Costo directo/ }).getByText(/2,431\.70/).first().waitFor();
  const path = join(directory, 'calendario.xlsx');
  const result = await page.evaluate(async (destination) => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const budget = data.projects[0].budgets[0];
    const context = { budget_id: budget.id, expected_revision: revision };
    const options = { period_days: 2, cut_dates: [] };
    const preview = await invoke('preview_calendar', { ...context, options });
    await invoke('export_calendar', { ...context, options, path: destination });
    return preview;
  }, path);
  assert.equal(result.rows[0].partial, '2431.70');
  assert.equal(result.rows[0].values.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0), 243170);
  assert.equal((await readFile(path)).subarray(0, 2).toString(), 'PK');
  console.log('Verificado con Microsoft Project real: exportación, fechas, 1920 minutos laborables y calendario XLSX.');
}

async function verifyFormula(page, save) {
  const value = await page.evaluate(async (save) => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const budget = data.projects[0].budgets[0];
    const context = { budget_id: budget.id, expected_revision: revision };
    const before = await invoke('load_formula_definitions', context);
    if (save) {
      const definition = { name: 'Fórmula de prueba', sub_budget_ids: [budget.sub_budgets[0].id],
        groups: [], monomials: [{ symbol: 'J', indices: ['47'] }], overhead_profit_index: null };
      await invoke('save_formula_definitions', { ...context, expected_version: before.version, entries: [{ id: 'formula-qa', definition }] });
    }
    const stored = await invoke('load_formula_definitions', context);
    const calculated = await invoke('calculate_formula', { ...context, definition: stored.entries[0].definition });
    return calculated.monomials[0];
  }, save);
  assert.equal(value.amount, '2431.698');
  assert.equal(value.coefficient, '1.000');
}

async function verifyScale(page) {
  const saveTime = await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const { nodes } = data.projects[0].budgets[0].sub_budgets[0];
    const original = nodes[1];
    for (let i = 2; i <= 5000; i++) {
      nodes.push({ ...original, id: `escala-${i}`, code: `01.${String(i).padStart(4, '0')}`, name: `Partida de escala ${i}`, quantity: '1' });
    }
    const start = performance.now();
    await invoke('save_workspace', { expected_revision: revision, data });
    return performance.now() - start;
  });
  const openStarted = performance.now();
  await page.reload();
  await page.getByRole('button', { name: 'Subpresupuesto', exact: true }).click();
  const budget = page.getByRole('table', { name: 'Partidas del presupuesto' });
  await page.locator('.budget-panel').getByText(/Costo directo.*52,671\.65/).waitFor();
  const openTime = performance.now() - openStarted;
  assert((await budget.getByRole('row').count()) < 50);
  await page.locator('.budget-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const row = budget.getByRole('row', { name: /Partida de escala 5000/ });
  await row.getByText('10.05', { exact: true }).first().waitFor();
  await row.dblclick();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Metrado directo', { exact: true }).fill('2');
  const editStarted = performance.now();
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await row.getByText('20.10', { exact: true }).waitFor();
  const editTime = performance.now() - editStarted;
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByText('Cambios guardados en SQLite.').waitFor();
  console.log(`5000 partidas reales: guardado inicial ${Math.round(saveTime)} ms, apertura con cálculo ${Math.round(openTime)} ms, edición a recálculo ${Math.round(editTime)} ms.`);
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-qa-'));
  const first = await openDesktop(directory);
  try {
    await enterBudget(first.page, directory);
    await verifyFormula(first.page, true);
    if (process.env.POWERCHOST_TEST_PROJECT === '1') await verifyProject(first.page, directory);
  } finally {
    await first.close();
  }
  const upgrade = process.env.POWERCHOST_TEST_UPGRADE_INSTALLER;
  if (upgrade) await promisify(execFile)(upgrade, ['/S'], { timeout: 60000, windowsHide: true });
  const second = await openDesktop(directory);
  try {
    await second.page.getByRole('button', { name: 'Subpresupuesto', exact: true }).click();
    await second.page.getByRole('row', { name: /Perfilado de talud/ }).getByText('2,431.70', { exact: true }).waitFor();
    await verifyFormula(second.page, false);
    if (process.env.POWERCHOST_TEST_SCALE === '1') await verifyScale(second.page);
  } finally {
    await second.close();
  }
  console.log(`Verificado en Tauri y SQLite reales: partida, insumo, precio, APU, S/ 2,431.70, XLSX, fórmula polinómica y reapertura. Datos de prueba: ${directory}`);
}

module.exports = { openDesktop };
if (require.main === module) main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
