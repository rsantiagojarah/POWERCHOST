const assert = require('node:assert/strict');
const { mkdtemp, readFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seed } = require('./formula-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const detail = page => page.getByRole('region', {name: 'Detalle del desagregado'});
const table = page => page.getByRole('table',{name:'Conceptos del pie de presupuesto'});

async function prepare(page) {
  assert.match(page.url(), /^https?:\/\/tauri\.localhost\//);
  const html = await readFile('ui/dist/index.html', 'utf8');
  assert(html.includes(await page.locator('script[type="module"]').first().getAttribute('src')));
  await seed(page);
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const {data, revision} = await invoke('load_workspace');
    const project = data.projects[0];
    if (project.id !== 'demo') throw Error('Se requiere la base sintética');
    project.name = 'Prueba del pie · Datos sintéticos';
    const b = project.budgets[0];
    b.name = 'Presupuesto de infraestructura';
    b.footer = {overhead_percent:'10',profit_percent:'7',tax_percent:'18'};
    const sub = b.sub_budgets[0];
    sub.nodes[0].parent_id = 'tit';
    sub.nodes[0].code = '01.01';
    sub.nodes.unshift({id:'tit',kind:'title',code:'01',name:'Obras preliminares',unit:'',quantity:'0',measurements:[]});
    data.resources.push({id:'foreign',code:'X999',name:'Insumo externo',kind:'material',unit:'und'});
    data.resources[0].name = 'Acero corrugado';
    data.resources[1].name = 'Gasolina';
    await invoke('save_workspace',{data,expected_revision:revision});
  });
  await page.reload();
}

async function enter(page) {
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  await page.getByLabel('Subpresupuesto del pie').selectOption('sub0');
  await text(table(page),'100,000.00').waitFor();
}

async function pick(page, action, name, confirm='Aceptar') {
  await button(detail(page),action).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  if (action === 'Insertar Título') {
    await button(dialog,'Nuevo').click();
    const editor = page.getByRole('dialog',{name:'Nuevo título del catálogo'});
    await editor.getByLabel('Descripción').fill(name);
    await button(editor,'Aplicar').click();
    await editor.waitFor({state:'hidden'});
    await dialog.getByRole('searchbox',{name:'Descripción'}).fill(name);
    await text(dialog,name).click();
    return button(dialog,'Aceptar').click();
  }
  if (action === 'Insertar Insumo') {
    await button(dialog,'Insumo externo').waitFor();
    await dialog.getByRole('searchbox',{name:'Descripción'}).fill(name);
    await button(dialog,name).click();
    return button(dialog,'Insertar insumo').click();
  }
  assert.equal(await text(dialog, 'Insumo externo').count(),0);
  await dialog.getByRole('searchbox').fill(name.toLowerCase());
  await text(dialog,name).click();
  await button(dialog, confirm).click();
}

async function exercise(page,dir) {
  await page.setViewportSize({width:1320,height:850});
  await enter(page);
  const gg = table(page).getByLabel('Porcentaje GG');
  await gg.click();
  const left = await button(page,'Asistente').boundingBox();
  const center = await table(page).boundingBox();
  const right = await button(page,'Subir').boundingBox();
  assert(left.x < center.x && Math.abs(right.x - (center.x + center.width)) < 16);
  await page.screenshot({path:join(dir,'pie.png')});
  await button(page,'Ins. Desagregado').click();
  assert.equal(await gg.inputValue(),'10');
  assert.equal(await table(page).locator('tbody tr').count(),7);
  await table(page).getByLabel('Descripción L1').fill('Gastos de obra');
  await pick(page,'Insertar Título','Administración de campo');
  await pick(page,'Insertar Insumo','Acero corrugado');
  const lower = detail(page);
  await lower.getByLabel('Cantidad',{exact:true}).fill('2');
  await text(lower,'1,420.00').waitFor();
  await pick(page,'Buscar Precio','Gasolina','Vincular insumo');
  await text(lower,'548.00').waitFor();
  assert.equal(await lower.locator('tbody tr').count(),2);
  await lower.getByLabel('N° Pers.').fill('3');
  await lower.getByLabel('Tiempo').fill('2');
  await lower.getByLabel('% Part.').fill('50');
  await text(lower,'822.00').waitFor();
  await pick(page,'Vinc. c/Análisis','Segundo análisis de prueba');
  await lower.getByLabel('Cantidad',{exact:true}).fill('1');
  await lower.getByText(/82,838.00/).waitFor();
  await button(lower,'Subir').click();
  await text(lower.locator('tbody tr').nth(1),'Segundo análisis de prueba').waitFor();
  await button(lower,'Bajar').click();
  await lower.getByText(/82,838.00/).waitFor();
  await page.screenshot({path:join(dir,'desagregado.png')});
  await page.setViewportSize({width:960,height:620});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button(lower,'Cerrar detalle').click();
  await table(page).getByLabel('Fórmula ST').fill('CD+GG+UT+L1');
  await text(table(page),'199,838.00').waitFor();
  await button(page,'Guardar').click();
  await text(page,'Cambios guardados en SQLite.').waitFor();
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const {data,revision} = await invoke('load_workspace');
    const b = data.projects[0].budgets[0];
    const rows = b.footer.lines[2].breakdown.rows;
    if (rows[1].resource_id !== 'r34' || rows[2].analysis_id !== 'secondary') throw Error('Vínculos perdidos');
    b.prices.find(p => p.resource_id === 'r34').amount = '300';
    b.prices.find(p => p.resource_id === 'r47').amount = '80000';
    const source = structuredClone(b);
    source.id = 'import-preview';
    source.name = 'Origen de prueba';
    source.sub_budgets = [{id:'other-sub',name:'Otros',nodes:[]}];
    source.analyses = [];
    source.prices = [];
    source.footer.lines[2].description = 'Otro detalle';
    source.footer.lines[2].breakdown.rows[1].resource_id = 'foreign';
    source.footer.lines[2].breakdown.rows[1].description = 'Insumo externo';
    data.projects[0].budgets.push(source);
    await invoke('save_workspace',{data,expected_revision:revision});
  });
}

async function main() {
  const dir = await mkdtemp(resolve('target','qa-pie-'));
  console.log(dir);
  const app = await openDesktop(dir);
  try {
    await prepare(app.page);
    await exercise(app.page,dir);
  } catch (error) {
    console.error((await app.page.locator('body').innerText()).slice(-850));
    await app.page.screenshot({path:join(dir,'error.png')});
    throw error;
  } finally { await app.close(); }
  const reopened = await openDesktop(dir);
  const page = reopened.page;
  try {
    await button(page,'Subpresupuesto').click();
    await button(page,'Pie de presupuesto').click();
    await button(page,'«Detalle»').click();
    await detail(page).getByText(/80,900.00/).waitFor();
    await text(detail(page),'Gasolina').click();
    await button(detail(page),'Quitar de la lista').click();
    assert.equal(await detail(page).locator('tbody tr').count(),2);
    await button(detail(page),'Cerrar detalle').click();
    await button(page,'Importar').click();
    const dialog = page.getByRole('dialog',{name:'Importar pie de presupuesto'});
    await text(dialog,'Otro detalle').waitFor();
    await dialog.getByRole('alert').filter({hasText:'Insumo externo'}).waitFor();
    await button(dialog,'Cancelar').click();
    assert.equal(await table(page).getByLabel('Descripción L1').inputValue(),'Gastos de obra');
    await button(page,'Importar').click();
    await button(dialog,'Reemplazar pie').click();
    assert.equal(await table(page).getByLabel('Descripción L1').inputValue(),'Otro detalle');
    await table(page).locator('tr[data-total=true]').getByText('???',{exact:true}).waitFor();
    console.log('Vista previa, aviso de vínculo ausente, cancelación y reemplazo del pie comprobados.');
    console.log('Detalle de presupuesto, vínculos, importes, orden, persistencia y recálculo verificados.');
  } finally { await reopened.close(); }
}
module.exports = { prepare, enter };
if (require.main === module) main().catch(error => {console.error(error);process.exitCode=1;});
