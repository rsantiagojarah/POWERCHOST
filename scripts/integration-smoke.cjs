const assert = require('node:assert/strict');
const { mkdtemp, readFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { requestClose } = require('./window-close-smoke.cjs');
const { discardFooter, toggleProfit } = require('./integration-footer.cjs');
const { seed, openPage, prepareExamples, term, iu } = require('./formula-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const choose = (page, pattern) => page.locator('.fp-tree').getByText(pattern).click();
const expectValue = (scope, value) => scope.getByText(value, { exact:true }).first().waitFor();
async function populate(page) {
  assert.match(page.url(), /^https?:\/\/tauri\.localhost\//);
  await seed(page);
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const {revision, data} = await invoke('load_workspace');
    const project = data.projects[0];
    project.name = 'INTEGRACIÓN · PIE + FÓRMULA · 0522 SINTÉTICA';
    const budget = project.budgets[0];
    budget.name = 'Dos pies individuales · ensayo local';
    const line = (id, description, formula, percent = '') => ({
      id, variable:id, description, kind:'calculation', formula, percent,
    });
    const lines = [line('CD','Costo directo',''), line('GG','Gastos generales','CD*%/100','10'),
      line('UT','Utilidad','CD*%/100','5'),line('ST','Subtotal','CD+GG+UT'),
      line('IGV','Impuesto','ST*%/100','18'),line('PT','Presupuesto total','ST+IGV')];
    const a = structuredClone(lines);
    a[1].percent = '20';
    a[2].ignore_in_polynomial = true;
    a[2].description = 'Utilidad excluida de la polinómica';
    const b = structuredClone(lines);
    b[1] = { ...b[1], kind:'breakdown', description:'Gastos desagregados', formula:'', percent:'',
      breakdown:{rows:[{ id:'detalle',kind:'resource',code:'r34',description:'Detalle de prueba',unit:'und',
        people:'',time:'',participation:'',quantity:'2',price:'10' }]} };
    b[2].percent = '0';
    budget.footer = { scope:'per_sub_budget', overhead_percent:'10',profit_percent:'5',tax_percent:'18',lines,
      sub_footers:[{sub_budget_id:'sub0',lines:a},{sub_budget_id:'sub1',lines:b}] };
    const saved = await invoke('save_workspace',{expected_revision:revision,data});
    const definition = {name:'Ensayo con cuatro IU',explicit_scope:true,sub_budget_ids:['sub0'],
      groups:[], monomials:[],overhead_profit_index:null};
    await invoke('save_formula_definitions',{budget_id:budget.id,expected_revision:saved.revision,expected_version:0,
      entries:[{id:'directo',code:'0522',definition},
        {id:'ambos',code:'PIE',definition:{...definition,name:'Ambos subpresupuestos con gastos',sub_budget_ids:['sub0','sub1'],
          overhead_profit_index:'05'}},
        {id:'vacia',code:'VAC',definition:{...definition,name:'Sin asignación',sub_budget_ids:[]}}]});
  });
  await prepareExamples(page);
  await page.reload();
}

async function checkOtherScopes(page) {
  for (const scope of ['summary_only','shared','per_sub_budget']) {
    await page.evaluate(async scope => {
      const invoke = window.__TAURI__.core.invoke;
      const {revision, data} = await invoke('load_workspace');
      const budget = data.projects[0].budgets[0];
      assertSynthetic(budget);
      function assertSynthetic(row) {
        if (row.id !== 'demo-budget' || data.projects[0].id !== 'demo') throw Error('Base no sintética');
      }
      budget.footer.scope = scope;
      await invoke('save_workspace',{expected_revision:revision,data});
    },scope);
    await page.reload();
    if (scope === 'per_sub_budget') return;
    await openPage(page);
    await choose(page,/Ambos subpresupuestos/);
    await button(page,'Insertar SubPpto').click();
    const dialog = page.getByRole('dialog');
    const first = dialog.getByRole('row').filter({hasText:'Infraestructura'});
    const total = scope === 'summary_only' ? '100,000.00' : '135,700.00';
    await first.locator('td').last().filter({hasText:total}).waitFor();
    await button(dialog,'Cancelar').click();
    await iu(page,'34').waitFor();
    if (scope === 'summary_only') assert.equal(await iu(page,'05').count(),0);
    else await expectValue(iu(page,'05'),'39,604.80');
    console.log('Alcance verificado',scope,total);
  }
}

async function checkNewDesign(page) {
  // El nuevo subpresupuesto aún no tiene pie individual.
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const {revision,data} = await invoke('load_workspace');
    const budget = data.projects[0].budgets[0];
    if (budget.id !== 'demo-budget') throw Error('Base inesperada');
    budget.footer.sub_footers = budget.footer.sub_footers.filter(s => s.sub_budget_id !== 'sub0');
    await invoke('save_workspace',{expected_revision:revision,data});
  });
  await page.reload();
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  const select = page.getByLabel('Subpresupuesto del pie');
  const gg = page.getByLabel('Porcentaje GG',{exact:true});
  await select.selectOption('sub0');
  await gg.fill('20');
  assert.equal(await gg.inputValue(),'20','El nuevo pie debe admitir su primera edición');
  await select.selectOption('');
  assert.equal(await gg.inputValue(),'10','Editar un subpresupuesto no altera la hoja resumen');
  await button(page,'Guardar').click();
  await expectValue(page,'Cambios guardados en SQLite.');
  await page.reload();
  await openPage(page);
  await choose(page,/Ambos subpresupuestos/);
  await expectValue(iu(page,'05'),'25,020.00');
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  await page.getByLabel('Mismo diseño en resumen y subpresupuestos').check();
  await gg.fill('15');
  await page.getByLabel('Diseño distinto por subpresupuesto').check();
  await select.selectOption('sub1');
  assert.equal(await gg.inputValue(),'15','Al separar los diseños se copia el pie común vigente');
  console.log('Edición individual guardada, fórmula recalculada y copia del pie común vigente.');
}

async function checkFooters(page) {
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  const select = page.getByLabel('Subpresupuesto del pie');
  const table = page.getByRole('table',{name:'Conceptos del pie de presupuesto'});
  await select.selectOption('sub0');
  await expectValue(table,'100,000.00');
  await expectValue(table,'147,500.00');
  await select.selectOption('sub1');
  await expectValue(table,'164,032.00');
  await expectValue(table,'193,581.36');
  await button(page,'Fórmula polinómica').click();
  await choose(page,/Ambos subpresupuestos/);
  await button(page,'Insertar SubPpto').click();
  const dialog = page.getByRole('dialog');
  for (const [name,direct,total] of [['Infraestructura','100,000.00','147,500.00'],
    ['Arquitectura','164,032.00','193,581.36']]) {
    const cells = dialog.getByRole('row').filter({hasText:name}).locator('td');
    await cells.nth(4).filter({hasText:total}).waitFor();
    assert.equal(await cells.nth(3).innerText(),direct);
    assert.equal(await cells.nth(4).innerText(),total);
  }
  await button(dialog,'Cancelar').click();
  await expectValue(iu(page,'05'),'20,020.00');
  await choose(page,/Sin asignación/);
  assert(await button(page,'Imprimir fórmula').isDisabled());
  console.log('Dos pies distintos: 147500.00 / 193581.36. GG atribuibles: 20020.00. UT excluida.');
}

async function checkReports(page, directory) {
  await choose(page,/Ejemplo agrupado/);
  await expectValue(term(page,'34'),'0.180');
  await expectValue(term(page,'34'),'5.56%');
  await expectValue(term(page,'39'),'94.44%');
  await page.screenshot({path:join(directory,'integracion.png')});
  const dialog = page.getByRole('dialog');
  for (const [name,value,file] of [['fórmula','K = 0.180*(Gr/G0)','formula'],['agrupamiento','0.984%','agrupamiento']]) {
    await button(page,'Imprimir '+name).click();
    await expectValue(dialog,value);
    await page.emulateMedia({media:'print'});
    assert(await dialog.locator('article').isVisible());
    assert(await button(dialog,'Imprimir').isHidden());
    await page.screenshot({path:join(directory,file+'.png')});
    await page.emulateMedia({media:'screen'});
    await button(dialog,'Cerrar').click();
  }
  const path = join(directory,'integracion.xlsx');
  await page.evaluate(async path => {
    const invoke = window.__TAURI__.core.invoke;
    const {revision} = await invoke('load_workspace');
    const context = {budget_id:'demo-budget',expected_revision:revision};
    const {entries} = await invoke('load_formula_definitions',context);
    const entry = entries.find(e => e.id === 'ejemplo');
    const names = {};
    for (const row of document.querySelectorAll('[aria-label="Grupos de índices"] tbody tr')) {
      names[row.querySelector('input').getAttribute('aria-label').split(' ').at(-1)] = row.cells[1].textContent;
    }
    await invoke('export_formula',{...context,entry,names,path});
  },path);
  assert.equal((await readFile(path)).subarray(0,2).toString(),'PK');
  console.log('Vistas previas, impresión CSS y XLSX',path);
}

async function discard(app) {
  const { page } = app;
  const row = term(page,'34');
  await button(row,'G').dblclick();
  await row.getByRole('textbox').fill('TEMP');
  await row.getByRole('textbox').press('Enter');
  await button(row,'TEMP').waitFor();
  const warning = page.getByRole('dialog',{name:'Cambios sin guardar'});
  requestClose(app.pid);
  await button(warning,'Cancelar').click();
  await button(row,'TEMP').waitFor();
  requestClose(app.pid);
  await warning.waitFor();
  const closed = page.waitForEvent('close');
  await button(warning,'Cerrar sin guardar').click();
  await closed;
  console.log('Cancelar conservó TEMP. Cerrar sin guardar cerró la ventana de prueba.');
}

async function main() {
  const demo = process.argv.includes('--demo');
  const dir = await mkdtemp(resolve('target',demo ? 'demo-0522-' : 'qa-integracion-'));
  console.log('Directorio aislado', dir);
  const app = await openDesktop(dir);
  try {
    await populate(app.page);
    if (!demo) await checkOtherScopes(app.page);
    await checkFooters(app.page);
    await checkReports(app.page,dir);
    if (!demo) await discard(app);
  } catch (error) {
    if (!app.page.isClosed()) console.error((await app.page.locator('body').innerText()).slice(-1500));
    throw error;
  } finally { await app.close(); }
  const reopened = await openDesktop(dir);
  try {
    await openPage(reopened.page);
    await choose(reopened.page,/Ejemplo agrupado/);
    const row = term(reopened.page,'34');
    await button(row,'G').waitFor();
    assert.equal(await button(row,'TEMP').count(),0);
    await choose(reopened.page,/Ambos subpresupuestos/);
    await expectValue(iu(reopened.page,'05'),'20,020.00');
    console.log('Tras reabrir, símbolo G y ambos pies conservados.');
    if (!demo) await discardFooter(reopened);
  } finally { await reopened.close(); }
  if (!demo) {
    const last = await openDesktop(dir);
    try {
      await checkFooters(last.page);
      await toggleProfit(last.page);
      await checkNewDesign(last.page);
    } finally { await last.close(); }
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
