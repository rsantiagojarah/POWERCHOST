const assert = require('node:assert/strict');
const { mkdir, mkdtemp, readdir, readFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');

process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { chromium } = require(process.env.POWERCHOST_PLAYWRIGHT_MODULE);
const { openDesktop } = require('./desktop-smoke.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const emptyData = { folders: [], projects: [], resources: [], catalogs: {} };

async function openBrowser() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--disable-gpu'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5000);
    await page.addInitScript((data) => {
      window.printCalls = [];
      window.__TAURI__ = { core: { invoke: async (command, args) => {
        switch (command) {
          case 'load_workspace': return JSON.parse(sessionStorage.getItem('work') ?? JSON.stringify({ revision: 0, data }));
          case 'save_workspace': {
            const saved = { revision: 1, data: args.data };
            sessionStorage.setItem('work', JSON.stringify(saved));
            return saved;
          }
          case 'save_formula_definitions':
            sessionStorage.setItem('formulas', JSON.stringify({ version: 1, entries: args.entries }));
            return { version: 1, entries: args.entries };
          case 'load_formula_definitions':
            return JSON.parse(sessionStorage.getItem('formulas') ?? '{"version":0,"entries":[]}');
          case 'preview_budget': return { totals: {
            nodes: [], analyses: [], footer_lines: [], direct_cost: '15', overhead: '0',
            profit: '0', subtotal: '15', tax: '0', total: '15',
          }, issues: [] };
          case 'preview_analysis': return { issues: [], totals: { id: args.analysis_id, unit_price: '5', components: [] } };
          case 'select_print_directory': return null;
          case 'export_print_reports':
            window.printCalls.push(args);
            if (args.path.endsWith('inexistente')) throw Error('No existe la carpeta de destino.');
            return args.selection.supplies.length + args.selection.groupings.length;
          default: throw Error('Comando inesperado: ' + command);
        }
      } } };
    }, emptyData);
    await page.goto(process.env.POWERCHOST_PRINT_URL ?? 'http://127.0.0.1:1420');
    return { page, close: () => browser.close() };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

async function seed(page, number) {
  await page.evaluate(async (number) => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    if (revision !== 0 || data.projects.length || data.resources.length) throw Error('Se requiere una base de prueba nueva.');
    const sub_budgets = ['Infraestructura', 'Arquitectura'].slice(0, number).map((name, i) => ({
      id: 'sub' + i, name, nodes: [{
        id: 'node' + i, name: 'Partida ' + i, kind: 'item', code: '01', unit: 'und',
        quantity: String(i + 1), analysis_id: 'analysis', parent_id: null, measurements: [],
      }],
    }));
    data.resources = [{ id: 'resource', code: '1', name: 'Material de prueba', unit: 'und', kind: 'material', unified_index: '05' }];
    const budget = {
      id: 'print-budget', name: 'Revisión de prueba', currency: 'PEN', status: 'draft', workday_hours: '8',
      sub_budgets, prices: [{ resource_id: 'resource', amount: '5' }],
      analyses: [{ id: 'analysis', name: 'Análisis de prueba', unit: 'und', productivity: '1',
        components: [{ id: 'component', resource_id: 'resource', mode: 'quantity', factor: '1' }] }],
      footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
    };
    data.projects = [{ id: 'project', name: 'Obra para imprimir', client: 'Cliente de prueba',
      location: 'Ubicación de prueba', folder_id: null, budgets: [budget] }];
    const saved = await invoke('save_workspace', { expected_revision: revision, data });
    const entries = ['Primera fórmula', 'Segunda fórmula'].slice(0, number).map((name, i) => ({
      id: 'formula' + i, code: '0' + (i + 1),
      definition: { name, explicit_scope: true, sub_budget_ids: sub_budgets.map(s => s.id), groups: [],
        monomials: [{ symbol: 'AG', indices: ['05'] }], overhead_profit_index: null },
    }));
    await invoke('save_formula_definitions', { budget_id: budget.id, expected_revision: saved.revision, expected_version: 0, entries });
  }, number);
  await page.reload();
  await button(page, 'Subpresupuesto').click();
}

async function exercise(page, directory, real) {
  await seed(page, 2);
  await button(page, 'Asistente para imprimir').click();
  const form = page.getByRole('dialog', { name: 'Asistente para imprimir', exact: true });
  const path = form.getByRole('textbox', { name: 'Carpeta destino' });
  const checked = form.getByRole('checkbox', { checked: true });
  const meters = form.getByRole('checkbox', { name: /Metrados/ });
  await form.getByRole('row', { name: /Segunda fórmula/ }).waitFor();
  assert.equal(await checked.count(), 13);
  assert.equal(await meters.count(), 2);
  assert(await meters.first().isDisabled());
  assert(!(await meters.first().isChecked()));
  await path.fill(directory);
  if (process.env.POWERCHOST_PRINT_CAPTURE) await form.screenshot({ path: process.env.POWERCHOST_PRINT_CAPTURE });
  await button(form, 'Quitar selección a todo').click();
  assert.equal(await checked.count(), 0);
  assert(await button(form, 'Aceptar').isDisabled());
  await button(form, 'Seleccionar todo').click();
  assert.equal(await checked.count(), 13);
  await button(form, 'Cancelar').click();
  await form.waitFor({ state: 'hidden' });
  assert.deepEqual(await readdir(directory), []);
  await button(page, 'Asistente para imprimir').click();
  await form.getByRole('row', { name: /Segunda fórmula/ }).waitFor();
  await button(form, 'Quitar selección a todo').click();
  await form.getByRole('checkbox', { name: 'Insumos de Arquitectura' }).check();
  await form.getByRole('checkbox', { name: 'Agrupamiento de Primera fórmula' }).check();
  await path.fill(join(directory, 'inexistente'));
  await button(form, 'Aceptar').click();
  await form.getByRole('alert').waitFor();
  assert.deepEqual(await readdir(directory), []);
  await path.fill(directory);
  if (!real) {
    await button(form, 'Seleccionar').click();
    assert.equal(await path.inputValue(), directory);
  }
  await button(form, 'Aceptar').click();
  const status = form.getByRole('status').filter({ hasText: '2 archivos Excel' });
  await status.waitFor();
  assert((await status.innerText()).includes(directory));
  if (real) {
    const files = (await readdir(directory)).sort();
    assert.deepEqual(files, ['05.02 Listado de Insumos Arquitectura.xlsx', '07.01 Agrupamiento Preliminar Primera fórmula.xlsx']);
    for (const file of files) assert.equal((await readFile(join(directory, file))).subarray(0, 2).toString(), 'PK');
    await button(form, 'Aceptar').click();
    await form.getByRole('alert').waitFor();
    assert.deepEqual((await readdir(directory)).sort(), files);
    await exportAll(page, form, path, directory);
  } else {
    const args = await page.evaluate(() => window.printCalls.at(-1));
    assert.equal(args.expected_formula_version, 1);
    assert.deepEqual(args.selection, { summary: false, expenses: false, total_supplies: false,
      budgets: [], analyses: [], supplies: ['sub1'], formulas: [], groupings: ['formula0'] });
  }
}

async function exportAll(page, form, path, directory) {
  const batch = resolve(directory, '..', 'lote-completo');
  await mkdir(batch);
  await path.fill(batch);
  await button(form, 'Seleccionar todo').click();
  await button(form, 'Aceptar').click();
  const result = form.getByRole('status').filter({ hasText: '13 archivos Excel' }).or(form.getByRole('alert'));
  await result.waitFor({ timeout: 45000 });
  assert.match(await result.innerText(), /13 archivos Excel/);
  const files = await readdir(batch);
  assert.equal(files.length, 13);
  for (const name of files) {
    assert.match(name, /^(01 |03\.0[12] |04\.0[12] |05[ .]|06 |07\.0[12] ).*\.xlsx$/);
    assert.equal((await readFile(join(batch, name))).subarray(0, 2).toString(), 'PK');
  }
  console.log('Lote de 13 libros comprobado en ' + batch);

  const stale = resolve(directory, '..', 'version-anterior');
  await mkdir(stale);
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { revision } = await invoke('load_workspace');
    const context = { budget_id: 'print-budget', expected_revision: revision };
    const formulas = await invoke('load_formula_definitions', context);
    await invoke('save_formula_definitions', { ...context, expected_version: formulas.version, entries: formulas.entries });
  });
  await path.fill(stale);
  await button(form, 'Aceptar').click();
  const error = form.getByRole('alert');
  await error.waitFor();
  assert.match(await error.innerText(), /Las fórmulas cambiaron/);
  assert.deepEqual(await readdir(stale), []);
}

(async () => {
  const real = process.argv.includes('--desktop');
  const root = await mkdtemp(resolve('target', 'qa-asistente-imprimir-'));
  const directory = join(root, 'excel');
  await mkdir(directory);
  const session = real ? await openDesktop(root) : await openBrowser();
  try {
    await exercise(session.page, directory, real);
    console.log('Asistente comprobado con dos subpresupuestos, dos fórmulas y exportación parcial.');
  } catch (error) {
    console.error(await session.page.getByRole('status').allTextContents());
    throw error;
  } finally { await session.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
