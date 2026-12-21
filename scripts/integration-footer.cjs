const assert = require('node:assert/strict');
const { requestClose } = require('./window-close-smoke.cjs');
const { openPage, iu } = require('./formula-smoke.cjs');
const button = (scope, name) => scope.getByRole('button', {name, exact:true});
async function infrastructure(page) {
  await button(page,'Subpresupuesto').click();
  await button(page,'Pie de presupuesto').click();
  await page.getByLabel('Subpresupuesto del pie').selectOption('sub0');
  const table = page.getByRole('table',{name:'Conceptos del pie de presupuesto'});
  await table.getByText('147,500.00',{exact:true}).waitFor();
  const gg = table.getByLabel('Porcentaje GG',{exact:true});
  assert.equal(await gg.inputValue(),'20');
  return {table,gg};
}

async function discardFooter({page,pid}) {
  const {table,gg} = await infrastructure(page);
  await gg.fill('30');
  await table.getByText('159,300.00',{exact:true}).waitFor();
  const warning = page.getByRole('dialog',{name:'Cambios sin guardar'});
  requestClose(pid);
  await button(warning,'Cancelar').click();
  assert.equal(await gg.inputValue(),'30');
  requestClose(pid);
  await warning.waitFor();
  const closed = page.waitForEvent('close');
  await button(warning,'Cerrar sin guardar').click();
  await closed;
  console.log('Cancelar conservó GG 30%, se cerró sin guardar el pie.');
}

async function toggleProfit(page) {
  const {table} = await infrastructure(page);
  console.log('Tras reabrir, GG 20% y 147,500.00 conservados.');
  const rows = table.locator('tbody tr');
  const count = await rows.count();
  await button(page,'Ins. Línea').click();
  await rows.nth(count).locator('td').first().click();
  await button(page,'Eliminar').click();
  assert.equal(await rows.count(),count);
  await table.getByLabel('Porcentaje UT',{exact:true}).click();
  await button(page,'Ignorar en Polinom.').click();
  await table.getByText('147,500.00',{exact:true}).waitFor();
  await button(page,'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.',{exact:true}).waitFor();
  await page.reload();
  await openPage(page);
  await page.locator('.fp-tree').getByText(/Ambos subpresupuestos/).click();
  await iu(page,'05').getByText('25,020.00',{exact:true}).waitFor();
  console.log('Incluir utilidad suma 5,000 a IU 05 y conserva el presupuesto.');
}
module.exports = { discardFooter, toggleProfit };
