const assert = require('node:assert/strict');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');
const { createPart } = require('./part-picker-smoke.cjs');
const { changeDecimal } = require('./inline-edit.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const field = (scope, name) => scope.getByLabel(name, { exact: typeof name === 'string' });
const modal = (page, name) => page.getByRole('dialog', { name, exact: true });
const snapshot = (page) => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));

async function save(page) {
  await button(page, 'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
}

async function addClient(page, form) {
  await button(form, 'Buscar cliente').click();
  const clients = modal(page, 'Clientes registrados');
  assert(await field(clients, 'Utilizar búsqueda avanzada').isChecked());
  await button(clients, 'Nuevo cliente').click();
  await field(clients, 'Nombre').fill('Municipalidad de prueba');
  await button(clients, 'Guardar ficha').click();
  await field(clients, 'Buscar por nombre').fill('prueba municipalidad');
  await button(clients, /^Seleccionar Municipalidad de prueba/).waitFor();
  await button(clients, 'Aceptar').click();
  assert.equal(await field(form, 'Cliente').inputValue(), 'Municipalidad de prueba');
}

async function chooseOfficialLocation(page, form) {
  await button(form, 'Buscar ubicación').click();
  const locations = modal(page, 'Buscador de ubicaciones');
  await field(locations, 'Buscar por distrito').fill('Miraflores');
  await field(locations, 'Buscar por provincia').fill('Arequipa');
  await field(locations, 'Buscar por departamento').fill('Arequipa');
  await button(locations, /Seleccionar MIRAFLORES, AREQUIPA, AREQUIPA · 040110/).waitFor();
  await button(locations, 'Aceptar').click();
  assert.equal(await field(form, 'Ubicación').inputValue(), 'MIRAFLORES, AREQUIPA, AREQUIPA');
}

async function createWork(page, name) {
  await button(page, 'Nueva obra').first().click();
  const form = modal(page, 'Nueva obra');
  assert.equal(await field(form, 'Código del proyecto').inputValue(), '(Auto)');
  assert.equal(await field(form, 'Horas por jornada').inputValue(), '8');
  assert.equal(await field(form, /Moneda/).inputValue(), 'PEN');
  assert(await field(form, 'Ítems correlativos entre subpresupuestos').isChecked());
  assert.equal(await field(form, 'Presupuesto por administración directa').isChecked(), false);
  await field(form, 'Nombre de la obra').fill(name);
  await addClient(page, form);
  await chooseOfficialLocation(page, form);
  await field(form, 'Localidad (opcional)').fill('Sector Norte');
  await field(form, 'Costo a').fill('2028-02-29');
  await field(form, 'Horas por jornada').fill('25');
  await button(form, 'Aplicar').click();
  await form.getByText(/hasta 24 horas/i).waitFor();
  await field(form, 'Horas por jornada').fill('7,5');
  await field(form, /Moneda/).selectOption('USD');
  await field(form, 'Grupo para análisis').fill('Corredor Norte');
  await field(form, 'Membrete izquierdo').fill('Municipalidad de prueba');
  await field(form, 'Membrete derecho').fill('Oficina técnica');
  await field(form, 'Presupuesto por administración directa').check();
  await field(form, 'Ítems correlativos entre subpresupuestos').uncheck();
  await button(form, 'Aplicar').click();
  await form.waitFor({ state: 'hidden' });
}

async function checkSaved(page, name) {
  const { data } = await snapshot(page);
  const project = data.projects.find((item) => item.name === name);
  assert(project && project.group_number > 0);
  assert.equal(project.client, 'Municipalidad de prueba');
  assert.equal(project.location, 'MIRAFLORES, AREQUIPA, AREQUIPA');
  assert.equal(project.budgets[0].currency, 'USD');
  assert.equal(Number(project.budgets[0].workday_hours), 7.5);
  assert.equal(project.budgets[0].direct_administration, true);
  assert.equal(project.budgets[0].consecutive_items, false);
  assert.equal(Number(project.budgets[0].footer.tax_percent), 18);
  assert.equal(project.settings.cost_date, '2028-02-29');
  assert.equal(project.settings.locality, 'Sector Norte');
  assert.equal(project.settings.analysis_group, 'Corredor Norte');
  assert.equal(project.settings.letterhead_left, 'Municipalidad de prueba');
  assert.equal(project.settings.letterhead_right, 'Oficina técnica');
  assert.equal(project.settings.direct_administration, true);
  assert.equal(project.settings.consecutive_items, false);
  assert.equal(data.catalogs.clients.find(({ id }) => id === project.settings.client_id).code, '0001');
  assert.equal(data.catalogs.locations.find(({ id }) => id === project.settings.location_id).code, '040110');
  assert.equal(data.catalogs.locations_seeded, true);
  assert.equal(data.catalogs.locations.length, 1892);
  return project;
}

async function verifyDirectAdministration(page) {
  await button(page, 'Subpresupuesto').click();
  await createPart(page, 'Partida de administración directa', '1');
  const registered = await snapshot(page);
  assert.equal(registered.data.projects[0].budgets[0].analyses.length, 1);
  assert.equal(registered.data.catalogs.clients.length, 1);
  assert.equal(registered.data.catalogs.locations.length, 1);

  await button(page, 'Insumos').click();
  await button(page, 'Nuevo insumo').click();
  const resource = modal(page, 'Nuevo insumo');
  await field(resource, 'Índice unificado').fill('21');
  await field(resource, 'Descripción').fill('Material de prueba');
  await field(resource, 'Unidad').fill('UND');
  await button(resource, 'Aplicar').click();
  await page.getByRole('table', { name: 'Catálogo de insumos y precios' }).getByRole('row', { name: /Material de prueba/ }).getByRole('cell').nth(6).dblclick();
  const price = modal(page, 'Precio del insumo');
  await field(price, 'Precio base sin IGV (USD)').fill('100');
  await button(price, 'Aplicar').click();

  await button(page, 'Subpresupuesto').click();
  await button(page, 'Insertar insumo').click();
  const picker = modal(page, 'Insertar insumo');
  await button(picker, 'Material de prueba').click();
  await button(picker, 'Insertar insumo').click();
  await button(picker, 'Cerrar').click();
  await changeDecimal(page, 'Cantidad de Material de prueba', '1');
  await button(page, 'Pie de presupuesto').click();
  const footer = page.getByRole('table', { name: 'Conceptos del pie de presupuesto' });
  await footer.getByRole('row').filter({ hasText: 'IGV incluido en los insumos' }).waitFor();
  await footer.getByRole('row').filter({ hasText: 'Total del presupuesto' }).getByText('118.00').waitFor();
  await button(page, 'Principal').click();
}

async function verifyReopened(page, name, project) {
  await button(page, 'Volver a abrir').click();
  await page.getByRole('cell', { name: 'Municipalidad de prueba', exact: true }).waitFor();
  await button(page.getByRole('toolbar', { name: 'Herramientas de proyectos' }), 'Editar datos').click();
  const form = modal(page, 'Editar obra');
  assert.equal(await field(form, 'Código del proyecto').inputValue(), String(project.group_number).padStart(4, '0'));
  assert.equal(await field(form, 'Costo a').inputValue(), '2028-02-29');
  await button(form, 'Hoy').click();
  const today = await page.evaluate(() => {
    const date = new Date();
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  });
  assert.equal(await field(form, 'Costo a').inputValue(), today);
  await button(form, 'Buscar cliente').click();
  const clients = modal(page, 'Clientes registrados');
  assert(await button(clients, 'Eliminar').isDisabled());
  await button(clients, 'Editar datos').click();
  await field(clients, 'Nombre').fill('Cambio cancelado');
  await button(clients, 'Guardar ficha').click();
  await button(clients, 'Cancelar').click();
  assert.equal(await field(form, 'Cliente').inputValue(), 'Municipalidad de prueba');
  await button(form, 'Cancelar').click();
  assert(await button(page, 'Guardar').isDisabled());
  const stillSaved = await checkSaved(page, name);
  assert.deepEqual(stillSaved, project);
}

async function verifyNumbering(page) {
  const name = 'OBRA DE PRUEBA CORRELATIVA ÁREA';
  await button(page, 'Nueva obra').first().click();
  const work = modal(page, 'Nueva obra');
  await field(work, 'Nombre de la obra').fill('Obra de prueba correlativa área');
  await button(work, 'Mayúsculas').click();
  assert.equal(await field(work, 'Nombre de la obra').inputValue(), name);
  await button(work, 'Administrar monedas').click();
  const currencies = modal(page, 'Editar moneda');
  await button(currencies, 'Nuevo').click();
  await field(currencies, 'Símbolo').fill('€');
  await field(currencies, 'Descripción').fill('Euros de prueba');
  await button(currencies, 'Guardar ficha').click();
  await field(currencies, 'Buscar por símbolo').fill('€');
  await button(currencies, /Seleccionar Euros de prueba/).waitFor();
  await button(currencies, 'Aceptar').click();
  assert.equal(await field(work, 'Moneda').inputValue(), '€');
  await button(work, 'Aplicar').click();
  await button(page, 'Subpresupuesto').click();
  async function addTitle(label) {
    await button(page, '＋ Título').click();
    await button(modal(page, 'Buscador de títulos'), 'Escribir').click();
    const dialog = modal(page, 'Agregar título');
    await field(dialog, 'Descripción').fill(label);
    await button(dialog, 'Aplicar').click();
  }
  await addTitle('Título en el primer subpresupuesto');
  await button(page, 'Obra y revisión').click();
  await button(page, 'Nuevo subpresupuesto').click();
  const sub = modal(page, 'Nuevo subpresupuesto');
  await field(sub, 'Nombre del subpresupuesto').fill('Segundo frente');
  await button(sub, 'Aplicar').click();
  await addTitle('Título en el segundo subpresupuesto');
  await save(page);
  const { data } = await snapshot(page);
  const project = data.projects.find((item) => item.name === name);
  assert(project.budgets[0].consecutive_items);
  assert.equal(project.budgets[0].currency, '€');
  assert.equal(data.catalogs.currencies.find(({ code }) => code === '€').name, 'Euros de prueba');
  assert.deepEqual(project.budgets[0].sub_budgets.map(({ nodes }) => nodes[0].code), ['01', '02']);

  await button(page, 'Principal').click();
  await button(page, 'Volver a abrir').click();
  await button(page.getByRole('toolbar', { name: 'Herramientas de proyectos' }), 'Editar datos').click();
  const reopened = modal(page, 'Editar obra');
  assert.equal(await field(reopened, 'Moneda').inputValue(), '€');
  await button(reopened, 'Cancelar').click();
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-project-form-'));
  const desktop = await openDesktop(directory);
  try {
    const name = 'Obra de prueba de la ficha';
    await createWork(desktop.page, name);
    await verifyDirectAdministration(desktop.page);
    await save(desktop.page);
    const project = await checkSaved(desktop.page, name);
    await verifyReopened(desktop.page, name, project);
    await verifyNumbering(desktop.page);
    console.log('Ficha de proyectos: guardado, primer APU, IGV en insumos, numeración correlativa y reapertura verificados.');
  } finally {
    await desktop.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
