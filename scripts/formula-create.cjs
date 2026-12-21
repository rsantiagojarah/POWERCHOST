const assert = require('node:assert/strict');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function createEmpty(page, name, code, cancelFirst = false) {
  const dialog = page.getByRole('dialog', { name: 'Nueva fórmula' });
  await button(page, 'Nueva fórmula').click();
  const automatic = dialog.getByLabel('Código (Auto)', { exact: true });
  await automatic.waitFor();
  assert.equal(await automatic.isEditable(), false);
  assert.equal(await automatic.inputValue(), code);
  if (cancelFirst) {
    await dialog.getByLabel('Descripción').fill('   ');
    await button(dialog, 'Aplicar').click();
    await dialog.getByRole('alert').waitFor();
    await button(dialog, 'Cancelar').click();
    assert.equal(await page.locator('.fp-tree > li').count(), 0);
    assert(await button(page, 'Guardar fórmulas').isDisabled());
    await button(page, 'Nueva fórmula').click();
    assert.equal(await automatic.inputValue(), code);
  }
  await dialog.getByLabel('Descripción').fill(name);
  await button(dialog, 'Aplicar').click();
  await page.locator('.fp-tree .fp-active').getByText('0 asignados').waitFor();
  assert.equal(await page.getByLabel('Seleccionar monomio 1').count(), 0);
  assert(await button(page, 'Calcular fórmula').isDisabled());
  assert(await button(page, 'Imprimir fórmula').isDisabled());
  assert(await button(page, 'Exportar a Excel').isDisabled());
}

async function save(page) {
  await button(page, 'Guardar fórmulas').click();
  await page.getByText('Fórmulas guardadas.', { exact: true }).waitFor();
}

async function checkEmptyReopen(page) {
  await page.locator('.fp-tree .fp-active').getByText('0 asignados').waitFor();
  const saved = await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { revision } = await invoke('load_workspace');
    return (await invoke('load_formula_definitions', { budget_id: 'demo-budget', expected_revision: revision })).entries[0];
  });
  assert.equal(saved.code, '01');
  assert.equal(saved.definition.explicit_scope, true);
  assert.deepEqual(saved.definition.sub_budget_ids, []);
  assert.equal(saved.definition.name, 'Ensayo con cuatro IU');
}

async function checkShared(page, openPage) {
  const dialog = page.getByRole('dialog');
  const rows = page.getByRole('table', { name: 'Monomios definidos' }).locator('tbody tr');
  const tree = page.locator('.fp-tree');
  async function assignOnlyArchitecture() {
    await button(page, 'Insertar SubPpto').click();
    await button(dialog,'Deseleccionar todos').click();
    await dialog.getByLabel('Agregar 02 Arquitectura').check();
    await button(dialog,'Aplicar').click();
    await rows.getByText('1.000', {exact:true}).waitFor();
    assert.equal(await rows.count(), 1);
    await rows.getByText('47', {exact:true}).waitFor();
    await rows.getByText('100.00%', {exact:true}).waitFor();
    await button(rows,'???').waitFor();
  }
  await assignOnlyArchitecture();
  await button(rows, '???').dblclick();
  await rows.getByRole('textbox').fill('J');
  await rows.getByRole('textbox').press('Enter');
  await button(rows, 'J').waitFor();
  await createEmpty(page, 'Alcance compartido', '02');
  await assignOnlyArchitecture();
  await save(page);
  await page.reload();
  await openPage(page);
  await tree.getByText(/Alcance compartido/).waitFor();
  assert.equal(await tree.getByText(/02 Arquitectura/).count(), 2);
  await tree.getByText(/Alcance compartido/).click();
  await button(rows,'???').waitFor();
  await tree.getByText(/Otra fórmula/).click();
  await button(rows,'J').waitFor();
  await tree.getByText(/Alcance compartido/).click();
  await button(page,'Quitar fórmula').click();
  await button(dialog,'Quitar').click();
  await tree.getByText(/Otra fórmula/).click();
}
module.exports = { createEmpty, checkEmptyReopen, checkShared, save };
