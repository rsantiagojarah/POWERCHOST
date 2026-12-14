const assert = require('node:assert/strict');
const { changeDecimal } = require('./inline-edit.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function save(page) {
  await button(page, 'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.').waitFor();
  return page.evaluate(async () => (await window.__TAURI__.core.invoke('load_workspace')).data);
}

function workspaceIds(project) {
  return [project.id, ...project.budgets.flatMap((budget) => [
    budget.id,
    ...budget.analyses.flatMap((apu) => [apu.id, ...apu.components.map((component) => component.id)]),
    ...budget.sub_budgets.flatMap((sub) => [
      sub.id, ...sub.nodes.flatMap((node) => [node.id, ...node.measurements.map((line) => line.id)]),
    ]),
  ])];
}

async function verifyWorkCopy(page, originalName) {
  await button(page, 'Principal').click();
  const revisions = page.getByRole('group', { name: 'Administración de revisiones' });
  await button(revisions, 'Duplicar').first().click();
  const revisionDialog = page.getByRole('dialog', { name: 'Duplicar revisión' });
  await revisionDialog.getByLabel('Nombre de la revisión', { exact: true }).fill('Segunda revisión');
  await button(revisionDialog, 'Aplicar').click();
  const destination = 'Carpeta de pruebas';
  await button(page, 'Nueva carpeta').click();
  const folder = page.getByRole('dialog', { name: 'Nueva carpeta' });
  await folder.getByLabel('Nombre de la carpeta', { exact: true }).fill(destination);
  await button(folder, 'Aplicar').click();
  const before = await save(page);
  const original = before.projects.find((project) => project.name === originalName);
  assert.equal(original.budgets.length, 2);
  assert(Number.isInteger(original.group_number));
  assert.deepEqual(original.budgets[1].analyses.map((analysis) => analysis.code),
    original.budgets[0].analyses.map((analysis) => analysis.code));

  await button(page, `Copiar obra ${originalName}`).click();
  await button(page, destination).click();
  await button(page, 'Pegar obra').click();
  await button(page.getByRole('toolbar', { name: 'Herramientas de proyectos' }), 'Editar datos').click();
  const copyDialog = page.getByRole('dialog', { name: 'Editar obra' });
  const copyName = 'Copia funcional de la obra';
  await copyDialog.getByLabel('Nombre de la obra', { exact: true }).fill(copyName);
  await button(copyDialog, 'Aplicar').click();
  const after = await save(page);
  const copy = after.projects.find((project) => project.name === copyName);
  assert.equal(copy.budgets.length, 2);
  assert(Number.isInteger(copy.group_number));
  assert.notEqual(copy.group_number, original.group_number);
  assert.equal(copy.folder_id, after.folders.find((entry) => entry.name === destination).id);
  assert.deepEqual(after.resources, before.resources);
  assert.deepEqual(after.projects.find((project) => project.id === original.id), original);
  const ids = new Set(workspaceIds(original));
  assert(workspaceIds(copy).every((id) => !ids.has(id)));
  const originalCodes = new Set(original.budgets.flatMap((budget) => budget.analyses.map(({ code }) => code)));
  assert(copy.budgets.every((budget) => budget.analyses.every(({ code }) => !originalCodes.has(code))));
  assert.deepEqual(copy.budgets[1].analyses.map((analysis) => analysis.code),
    copy.budgets[0].analyses.map((analysis) => analysis.code));
  copy.budgets.forEach((budget, index) => {
    assert.deepEqual(budget.prices, original.budgets[index].prices);
    assert.deepEqual(budget.sub_budgets[0].nodes.map((node) => node.name),
      original.budgets[index].sub_budgets[0].nodes.map((node) => node.name));
    const items = budget.sub_budgets[0].nodes.filter((node) => node.kind === 'item');
    assert.equal(items[0].analysis_id, items[1].analysis_id);
    assert.notEqual(items[2].analysis_id, items[0].analysis_id);
  });

  await button(page, `Abrir presupuesto de ${copyName}`).click();
  const copyPart = page.getByRole('table', { name: 'Partidas del presupuesto' })
    .getByRole('row').filter({ hasText: 'APU C' });
  await copyPart.click();
  await changeDecimal(page, 'Precio de Equipo de prueba', '30');
  await copyPart.getByText('138.22', { exact: true }).first().waitFor();
  const edited = await save(page);
  assert.deepEqual(edited.projects.find((project) => project.id === original.id), original);
  const editedCopy = edited.projects.find((project) => project.id === copy.id);
  assert.deepEqual(editedCopy.budgets[1].prices, copy.budgets[1].prices);
  await button(page, 'Principal').click();
  await button(page, 'Todas las carpetas').click();
}

module.exports = { verifyWorkCopy };
