const assert = require('node:assert/strict');
const { mkdir, mkdtemp, readFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { createEmpty, checkEmptyReopen, checkShared, save } = require('./formula-create.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const group = page => page.getByRole('region', { name: /2\. Agrupamiento/ });
const terms = page => page.getByRole('region', { name: /3\. Conformación/ });
const iu = (page, id) => group(page).locator('tbody tr').filter({ has: page.getByLabel('Seleccionar IU ' + id, { exact: true }) });
const term = (page, id) => terms(page).locator('tbody tr').filter({ has: page.locator('td.code').filter({hasText:new RegExp('^'+id+'$')}) });
const ctrl = { modifiers: ['Control'] };

async function seed(page) {
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { revision, data } = await invoke('load_workspace');
    if (revision !== 0 || data.projects.length || data.resources.length) throw Error('Se requiere una base de prueba nueva');
    const samples = [['29', '710'], ['34', '274'], ['39', '17000'], ['47', '82016']];
    data.resources = samples.map(([code]) => ({
      id: 'r' + code, code, name: 'Insumo sintético ' + code, unit: 'und', kind: 'material', unified_index: code,
    }));
    const budget = { id: 'demo-budget', name: 'Prueba de fórmula · datos sintéticos', currency: 'PEN', status: 'draft',
      workday_hours: '8', sub_budgets: ['01 Infraestructura', '02 Arquitectura'].map((name,i) => ({
        id: 'sub' + i, name, nodes: [{ id: 'node' + i, name: 'Partida sintética ' + i, kind: 'item', code: '01',
          unit: 'und', quantity: String(i + 1), analysis_id: i ? 'secondary' : 'apu', parent_id: null, measurements: [] }],
      })),
      prices: samples.map(([id,amount]) => ({ resource_id: 'r' + id, amount })),
      analyses: [{ id: 'apu', name: 'Composición de prueba', unit: 'und', productivity: '1',
        components: samples.map(([id]) => ({ id: 'c' + id, resource_id: 'r' + id, mode: 'quantity', factor: '1' })) },
        { id:'secondary', name:'Segundo análisis de prueba', unit:'und', productivity:'1',
          components:[{id:'secondary-47',resource_id:'r47',mode:'quantity',factor:'1'}] }],
      footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' } };
    data.projects = [{ id: 'demo', name: 'DEMO AISLADA · FÓRMULA 0522', client: 'Cliente de prueba', location: 'Ubicación de prueba',
      settings: { cost_date: '2026-12-20' }, budgets: [budget] }];
    await invoke('save_workspace', { expected_revision: revision, data });
  });
  await page.reload();
}

async function openPage(page) {
  assert.match(page.url(), /^https?:\/\/tauri\.localhost\//, 'Debe ejecutarse el paquete local integrado');
  const html = await readFile('ui/dist/index.html','utf8');
  const script = await page.locator('script[type="module"]').first().getAttribute('src');
  assert(script && html.includes(script), 'Debe cargar los recursos de esta compilación');
  await button(page, 'Fórmula polinómica').click();
  await button(page, 'Insertar SubPpto').waitFor();
}

async function create(page) {
  await checkEmptyReopen(page);
  await button(page, 'Editar fórmula').click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Código').fill('0522');
  await form.getByLabel('Descripción').fill('Ensayo con cuatro IU');
  await button(form,'Aplicar').click();
  await button(page,'Insertar SubPpto').click();
  await form.getByText('100,000.00', { exact:true }).first().waitFor();
  assert.equal(await form.locator(':checked').count(),0);
  await button(form,'Seleccionar todos').click();
  assert.equal(await form.locator(':checked').count(),2);
  await button(form,'Restaurar checks').click();
  assert.equal(await form.locator(':checked').count(),0);
  await button(form,'Seleccionar todos').click();
  await button(form,'Aplicar').click();
  await page.locator('.fp-tree').getByText(/02 Arquitectura/).click();
  await button(page,'Quitar ítem').click();
  await iu(page,'29').getByText('0.710%', { exact:true }).first().waitFor();
  await button(page,'Guardar fórmulas').click();
  await page.getByText('Fórmulas guardadas.').waitFor();
}

async function symbol(page,id,value) {
  const row = term(page,id);
  await button(row,'???').dblclick();
  await row.getByRole('textbox').fill(value);
  await row.getByRole('textbox').press('Enter');
  await button(row,value).waitFor();
}

async function exercise(page, directory) {
  await iu(page,'29').locator('.fp-name').click();
  await iu(page,'34').locator('.fp-name').click(ctrl);
  await button(group(page),'Agrupar').click();
  await iu(page,'29').getByText('0.984%').waitFor();
  await term(page,'29').getByText('0.010').waitFor();
  assert.equal(await term(page,'34').count(),0);
  await iu(page,'34').locator('.fp-name').click();
  await button(group(page),'Desagrupar').click();
  await term(page,'34').waitFor();
  await iu(page,'29').locator('.fp-name').click();
  await button(page,'Tomar valor de').click();
  await page.getByRole('img',{name:'Origen IU 29'}).waitFor();
  await iu(page,'34').locator('.fp-name').click();
  await button(page,'Sumar valor a').click();
  await iu(page,'34').getByText('0.984%').waitFor();
  await term(page,'34').getByText('0.010').waitFor();
  await symbol(page,'34','G');
  await symbol(page,'39','IG');
  await term(page,'34').locator('td.code').click();
  await button(page,'Bajar').click();
  await group(page).locator('tbody tr').first().getByLabel('Seleccionar IU 39').waitFor();
  await button(page,'Subir').click();
  await group(page).locator('tbody tr').first().getByLabel('Seleccionar IU 34').waitFor();
  await term(page,'39').locator('td.code').click(ctrl);
  await button(terms(page),'Agrupar').click();
  await term(page,'34').getByText('0.180').waitFor();
  await term(page,'34').getByText('5.56%').waitFor();
  await term(page,'39').getByText('94.44%').waitFor();
  await page.screenshot({ path: join(directory,'formula.png') });
  await button(page,'Imprimir fórmula').click();
  const report = page.getByRole('dialog');
  await report.getByText('K = 0.180*(Gr/G0)', {exact:true}).waitFor();
  await report.getByText(/incompleta/i).waitFor();
  await report.getByText(/2026-12-20/).waitFor();
  await page.screenshot({ path: join(directory,'informe.png') });
  assert.equal(await report.locator('tbody tr').last().locator('td').first().innerText(),'');
  await button(report,'Cerrar').click();
  await button(page,'Imprimir agrupamiento').click();
  await report.getByText('0.984%').waitFor();
  await page.screenshot({ path: join(directory,'grupos.png') });
  await button(report,'Cerrar').click();
  await button(page,'Guardar fórmulas').click();
  await page.getByText('Fórmulas guardadas.').waitFor();
  const path = join(directory,'resultado.xlsx');
  await page.evaluate(async path => {
    const invoke = window.__TAURI__.core.invoke;
    const context = { budget_id:'demo-budget', expected_revision:(await invoke('load_workspace')).revision };
    const { entries,version } = await invoke('load_formula_definitions',context);
    await invoke('export_formula',{ ...context, entry: entries[0], names: {}, path });
    async function rejects(change, expected) {
      try { await invoke('save_formula_definitions', { ...context, entries, expected_version:version, ...change }); }
      catch(e) { if (String(e).includes(expected)) return; throw e; }
      throw Error('No rechazó ' + expected);
    }
    await rejects({ expected_version:version-1 },'actualizaron');
    await rejects({ entries:[entries[0],{...entries[0],id:'otra'}] },'código único');
  },path);
  assert.equal((await readFile(path)).subarray(0,2).toString(),'PK');
  await createEmpty(page, 'Otra fórmula', '01');
  await button(page,'Editar fórmula').click();
  await report.getByLabel('Código').fill('0522');
  await button(report,'Aplicar').click();
  await report.getByText(/Ya existe/).waitFor();
  await button(report,'Cancelar').click();
  await checkShared(page, openPage);
  await button(page,'Quitar fórmula').click();
  await button(report,'Quitar').click();
  await term(page,'34').getByText('0.180').waitFor();
  await button(page,'Borrar estructura').click();
  await button(report,'Cancelar').click();
  await term(page,'34').getByText('0.180').waitFor();
  await button(page,'Guardar fórmulas').click();
  await page.getByText('Fórmulas guardadas.').waitFor();
  // Cambiar a un único IU después de guardar no debe romper la edición ni
  // alterar la versión de disco hasta volver a pulsar Guardar.
  await button(page,'Insertar SubPpto').click();
  await button(report,'Deseleccionar todos').click();
  await report.getByLabel('Agregar 02 Arquitectura').check();
  await button(report,'Aplicar').click();
  await page.getByRole('dialog',{name:'Actualizar estructura'}).waitFor();
  await button(report,'Aplicar').click();
  await term(page,'47').getByText('1.000').waitFor();
  assert.equal(await term(page,'34').count(),0);
  await button(page,'Insertar SubPpto').click();
  await button(report,'Seleccionar todos').click();
  await button(report,'Aplicar').click();
  await term(page,'34').waitFor();
  assert.equal(await terms(page).locator('tbody tr').count(),4);
}

async function prepareExamples(page) {
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const context = { budget_id:'demo-budget', expected_revision:(await invoke('load_workspace')).revision };
    const { entries,version } = await invoke('load_formula_definitions',context);
    const example = structuredClone(entries[0]);
    example.id = 'ejemplo';
    example.code = 'G';
    example.definition.name = 'Ejemplo agrupado · 0.180';
    example.definition.groups = [{representative:'34', members:['29']}];
    example.definition.monomials = [{symbol:'G', indices:['34','39']},{symbol:'', indices:['47']}];
    await invoke('save_formula_definitions',{...context, entries:[...entries, example], expected_version:version});
  });
}

async function main() {
  const demo = process.argv.includes('--demo');
  const root = resolve('target');
  await mkdir(root, { recursive:true });
  const directory = await mkdtemp(join(root, demo ? 'demo-0522-' : 'qa-formula-'));
  console.log('Directorio aislado', directory);
  const initial = await openDesktop(directory);
  try {
    assert.match(initial.page.url(), /^https?:\/\/tauri\.localhost\//);
    await seed(initial.page);
    await openPage(initial.page);
    await createEmpty(initial.page, 'Ensayo con cuatro IU', '01', true);
    await save(initial.page);
  } finally { await initial.close(); }
  const desktop = await openDesktop(directory);
  const {page} = desktop;
  try {
    await openPage(page);
    await create(page);
    if (demo) await prepareExamples(page);
    else await exercise(page,directory);
  } catch(error) {
    console.error((await page.locator('body').innerText()).slice(-1600));
    throw error;
  } finally { await desktop.close(); }
  const second = await openDesktop(directory);
  try {
    await openPage(second.page);
    await second.page.getByText(/Ensayo con cuatro IU/).waitFor();
    if (!demo) await term(second.page,'34').getByText('0.180').waitFor();
    else {
      await iu(second.page,'34').getByText('0.274%').first().waitFor();
      await second.page.getByText(/Ejemplo agrupado/).click();
      await term(second.page,'34').getByText('0.180').waitFor();
    }
    console.log('Verificado en Tauri con SQLite, reapertura y UI integrada', second.page.url());
  } finally { await second.close(); }
}
module.exports = { seed, openPage, create, prepareExamples, symbol, term, iu };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
