const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { prepare, enter } = require('./footer-smoke.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const table = page => page.getByRole('table',{name:'Conceptos del pie de presupuesto'});
const detail = page => page.getByRole('region',{name:'Detalle del desagregado'});
const row = page => detail(page).locator('tbody tr').filter({hasText:'Insumo externo'});
const total = (page, value) => table(page).locator('tr[data-total=true]').getByText(value,{exact:true}).waitFor();
const picker = page => page.getByRole('dialog',{name:'Insertar insumo',exact:true});

async function exercise(page) {
  await prepare(page);
  await enter(page);
  assert.equal(await button(page,'Ejemplo de GG').count(),0);
  await button(page,'Gastos generales').click();
  await button(page.getByRole('dialog'),'Cancelar').click();
  assert.equal(await table(page).getByLabel('Fórmula GG').inputValue(),'CD*%/100');
  await button(page,'Gastos generales').click();
  await button(page.getByRole('dialog'),'Desagregar').click();
  await total(page,'126,260.00');

  await button(detail(page),'Insertar Título').click();
  const titles = page.getByRole('dialog',{name:'Buscador de títulos'});
  await button(titles,'Escribir').click();
  const manual = page.getByRole('dialog',{name:'Insertar título', exact:true});
  await manual.getByLabel('Descripción').fill('Personal');
  await button(manual,'Aplicar').click();
  await detail(page).getByText('Personal',{exact:true}).waitFor();

  await button(detail(page),'Insertar Insumo').click();
  await picker(page).getByRole('table',{name:'Resultados de insumos'}).waitFor();
  await picker(page).getByRole('searchbox',{name:'Descripción'}).fill('externo');
  await page.keyboard.press('Control+s');
  await button(picker(page),'Insumo externo').dblclick();
  await row(page).getByLabel('Cantidad').fill('2');
  await total(page,'???');
  const stored = await page.evaluate(async () => (await window.__TAURI__.core.invoke('load_workspace')).data);
  assert(!stored.projects[0].budgets[0].footer.lines?.some(line => line.kind === 'breakdown'));
  await button(detail(page),'Insertar Insumo').click();
  await button(picker(page),'Insumo externo').click();
  assert(await button(picker(page),'Eliminar insumo').isDisabled());
  await page.keyboard.press('Escape');
  await picker(page).waitFor({state:'hidden'});

  await button(detail(page),'Editar precio').click();
  const price = page.getByRole('dialog',{name:'Precio del insumo'});
  await price.getByLabel('Precio (PEN)',{exact:true}).fill('5000');
  await button(price,'Aplicar').click();
  await total(page,'138,060.00');
  await detail(page).getByText('10.00 % del costo directo').waitFor();
  await row(page).getByLabel('Cantidad').fill('2.001');
  await detail(page).getByText('10.01 % del costo directo').waitFor();
  await row(page).getByLabel('Cantidad').fill('3');
  await total(page,'143,960.00');
  await button(page,'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.',{exact:true}).waitFor();
  const saved = await page.evaluate(async () => {
    const {data} = await window.__TAURI__.core.invoke('load_workspace');
    const budget = data.projects[0].budgets[0];
    return {price:budget.prices.find(p => p.resource_id === 'foreign')?.amount,
      id:budget.footer.lines.find(line => line.variable === 'GG').breakdown.rows[1].resource_id,
      count:data.resources.filter(r => r.id === 'foreign').length};
  });
  assert.equal(Number(saved.price),5000);
  assert.equal(saved.id,'foreign');
  assert.equal(saved.count,1);
}

async function main() {
  const dir = await mkdtemp(resolve('target','qa-catalog-'));
  console.log(dir);
  const app = await openDesktop(dir);
  try { await exercise(app.page); } finally { await app.close(); }
  const reopened = await openDesktop(dir);
  try {
    const page = reopened.page;
    await enter(page);
    await button(page,'Gastos generales').click();
    await total(page,'143,960.00');
    await detail(page).getByText('15.00 % del costo directo').waitFor();
    assert.equal(await row(page).getByLabel('Cantidad').inputValue(),'3');
    await button(detail(page),'Insertar Insumo').click();
    await picker(page).locator('tbody tr').filter({hasText:'Insumo externo'}).getByText('5,000.00').waitFor();
    console.log('Catálogo completo, precio común, protección, cálculo, guardado y reapertura correctos.');
  } finally { await reopened.close(); }
}
main().catch(error => {console.error(error);process.exitCode=1;});
