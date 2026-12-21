const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { openPage, iu, term } = require('./formula-smoke.cjs');
const { createEmpty, save } = require('./formula-create.cjs');
const button = (scope, name) => scope.getByRole('button', {name, exact:true});
const index = page => page.getByLabel('IU de gastos generales y utilidad');
const expectText = (scope, text) => scope.getByText(text, {exact:true}).first().waitFor();

async function newBudget(page) {
  const form = page.getByRole('dialog');
  await button(page,'Nueva obra').first().click();
  await form.getByLabel('Nombre de la obra',{exact:true}).fill('Verificación de contrata');
  await button(form,'Aplicar').click();
  await button(page,'Guardar').click();
  await expectText(page,'Cambios guardados en SQLite.');
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const {data,revision} = await invoke('load_workspace');
    const project = data.projects[0];
    if (project.name !== 'Verificación de contrata' || data.projects.length !== 1 || data.resources.length) {
      throw Error('Se requiere una sesión de prueba nueva');
    }
    const budget = project.budgets[0];
    if (budget.direct_administration || Number(budget.footer.overhead_percent) !== 10 ||
        Number(budget.footer.profit_percent) !== 7 || Number(budget.footer.tax_percent) !== 18) throw Error('Pie inicial incorrecto');
    data.resources.push({id:'labor',name:'Operario',code:'47-00001',unit:'hh',kind:'labor',unified_index:'47'});
    budget.prices.push({resource_id:'labor',amount:'100'});
    budget.analyses.push({id:'apu',name:'Trabajo',unit:'und',productivity:'1',
      components:[{id:'c',resource_id:'labor',mode:'quantity',factor:'1'}]});
    budget.sub_budgets[0].nodes.push({id:'n',name:'Trabajo',kind:'item',code:'01',unit:'und',
      quantity:'1000',analysis_id:'apu',measurements:[]});
    await invoke('save_workspace',{data,expected_revision:revision});
  });
  await page.reload();
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  const table = page.getByRole('table',{name:'Conceptos del pie de presupuesto'});
  await expectText(table,'138,060.00');
  assert.deepEqual(await table.locator('td.footer-role').allTextContents(),
    ['Por insumos','GG + UT','GG + UT','Sin sumar','Excluido','Excluido']);
  assert.deepEqual(await table.locator('tbody tr td:last-child').allTextContents(),
    ['100,000.00','10,000.00','7,000.00','117,000.00','21,060.00','138,060.00']);
}

async function main() {
  const directory = await mkdtemp(resolve('target','qa-defaults-'));
  const app = await openDesktop(directory);
  const { page } = app;
  try {
    await newBudget(page);
    await openPage(page);
    await createEmpty(page,'Contrata','01');
    assert.equal(await index(page).inputValue(),'39');
    await button(page,'Insertar SubPpto').click();
    const scope = page.getByRole('dialog');
    await button(scope,'Seleccionar todos').click();
    await button(scope,'Aplicar').click();
    await expectText(iu(page,'39'),'17,000.00');
    await expectText(iu(page,'47'),'100,000.00');
    await expectText(term(page,'39'),'0.145');
    await expectText(term(page,'47'),'0.855');
    await save(page);
    await page.reload();
    await openPage(page);
    await expectText(term(page,'39'),'0.145');
    assert.equal(await index(page).inputValue(),'39');
    await index(page).selectOption('');
    await expectText(term(page,'47'),'1.000');
    await save(page);
    await page.reload();
    await openPage(page);
    await expectText(term(page,'47'),'1.000');
    assert.equal(await index(page).inputValue(),'');
    await expectText(page,'Sin IU asignado para gastos generales y utilidad.');
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const {data,revision} = await invoke('load_workspace');
      data.projects[0].budgets[0].footer.scope = 'summary_only';
      await invoke('save_workspace',{data,expected_revision:revision});
    });
    await page.reload();
    await openPage(page);
    await expectText(page,'Pie solo en hoja resumen. Los subpresupuestos aportan únicamente el costo directo.');
    await index(page).selectOption('39');
    await expectText(term(page,'47'),'1.000');
    assert.equal(await term(page,'39').count(),0);
    console.log('Contrata, porcentajes, seis filas, IU 39, incidencias y elección guardada correctos.');
  } finally { await app.close(); }
}
main().catch(error => {console.error(error); process.exitCode=1;});
