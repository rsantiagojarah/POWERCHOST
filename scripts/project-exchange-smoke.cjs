const assert = require('node:assert/strict');
const { mkdir, mkdtemp, readFile, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
async function dialogs(page, path) {
  await page.evaluate(path => {
    window.__archiveInvoke ||= window.__TAURI__.core.invoke;
    const wrapped = (command, args) => command === 'select_project_archive'
      ? path ? window.__archiveInvoke('import_project_archive', { ...args, path }) : Promise.resolve(null)
      : window.__archiveInvoke(command, args);
    window.__TAURI__ = { core: { invoke: wrapped }, dialog: { save: async () => path }, window: window.__TAURI__.window };
    if (window.__TAURI__.core.invoke !== wrapped) throw new Error('No se pudo sustituir el selector nativo para la prueba');
  }, path);
}
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/project-exchange-'));
  let desktop = await openDesktop(directory);
  try {
    let { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const saved = await invoke('load_workspace');
      const other = structuredClone(saved.data.projects[0]);
      other.id = 'other-project'; other.name = 'Otra obra'; other.budgets = [];
      saved.data.projects.push(other);
      saved.data.resources.push({ ...saved.data.resources[0], id: 'unrelated', code: '99999', name: 'Insumo ajeno' });
      const result = await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
      await invoke('save_formula_definitions', { budget_id: 'layout-budget', expected_revision: result.revision,
        expected_version: 0, entries: [{ id: 'f1', definition: { name: 'Fórmula de prueba', sub_budget_ids: ['layout-sub-a'],
          groups: [], monomials: [], overhead_profit_index: null } }] });
    });
    await page.reload();
    await page.getByRole('table', { name: 'Obras guardadas' }).waitFor();
    assert.equal(await button(page, 'Exportar Excel').count(), 0);
    const before = await snapshot(page);
    const path = join(directory, 'obra.powerchost');
    await dialogs(page, path);
    await button(page, 'Exportar').click();
    await page.getByText('Obra exportada en formato PowerChost.', { exact: true }).waitFor();
    const archive = JSON.parse(await readFile(path, 'utf8'));
    assert.equal(archive.format, 'powerchost.project');
    assert.equal(archive.project.id, 'layout-project');
    assert.equal(archive.project.budgets.length, 2);
    assert.equal(archive.resources.length, 1);
    assert.equal(archive.project.folder_id, null);
    assert.equal(archive.extensions[0].feature, 'formulas');
    assert.deepEqual(await snapshot(page), before);
    for (const width of [1920, 960]) {
      await page.setViewportSize({ width, height: width === 960 ? 620 : 1080 });
      for (const name of ['Importar', 'Exportar']) {
        const box = await button(page, name).boundingBox(); assert(box && box.x >= 0 && box.x + box.width <= width);
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await dialogs(page, null);
    await button(page, 'Exportar').click();
    await button(page, 'Importar').click();
    assert.deepEqual(await snapshot(page), before, 'Cancelar no escribe');
    await dialogs(page, path);
    for (const bad of [{ ...archive, version: 99 },
      { ...archive, resources: archive.resources.map(r => ({ ...r, name: 'Conflicto' })) }]) {
      await writeFile(path, JSON.stringify(bad));
      await button(page, 'Importar').click();
      await page.waitForFunction(() => document.querySelector('.error-text')?.textContent);
      assert.deepEqual(await snapshot(page), before);
    }
    await writeFile(path, JSON.stringify(archive));
    await button(page, 'Importar').click();
    await page.getByText('Obra importada y guardada en la base actual.', { exact: true }).waitFor();
    const first = await snapshot(page);
    const imported = first.data.projects.at(-1);
    assert.equal(first.revision, before.revision + 1);
    assert.equal(first.data.projects.length, 3);
    assert.deepEqual(first.data.projects.slice(0, 2), before.data.projects);
    assert.deepEqual(first.data.resources, before.data.resources);
    assert.notEqual(imported.id, archive.project.id);
    assert.notEqual(imported.budgets[0].id, archive.project.budgets[0].id);
    assert.equal(imported.budgets[1].status, 'closed');
    assert.deepEqual(imported.budgets[0].sub_budgets, archive.project.budgets[0].sub_budgets);
    assert.deepEqual(imported.budgets[0].prices, archive.project.budgets[0].prices);
    const formulas = await page.evaluate(({ id, revision }) => window.__TAURI__.core.invoke('load_formula_definitions',
      { budget_id: id, expected_revision: revision }), { id: imported.budgets[0].id, revision: first.revision });
    assert.deepEqual(formulas.entries, archive.extensions[0].payload);
    const table = page.getByRole('table', { name: 'Obras guardadas' });
    const selected = table.locator('tr.selected');
    assert((await selected.textContent()).includes(imported.name));
    await button(page, 'Carpeta vacía').click();
    assert(await button(page, 'Exportar').isDisabled());
    await button(page, 'Importar').click();
    await page.waitForFunction(count => window.__archiveInvoke('load_workspace').then(s => s.data.projects.length === count), 4);
    const twice = await snapshot(page);
    assert.notEqual(twice.data.projects.at(-1).name, imported.name);
    assert.equal(twice.data.projects.at(-1).folder_id, 'layout-empty');
    assert.equal(await button(page, 'Guardar').isDisabled(), true, 'La importación queda guardada');
    await desktop.close(); desktop = await openDesktop(directory); page = desktop.page;
    await page.getByRole('table', { name: 'Obras guardadas' }).waitFor();
    assert.deepEqual(await snapshot(page), twice, 'La obra importada persiste al reabrir');
    await button(page, 'Subpresupuesto').click();
    await page.getByRole('table', { name: 'Partidas del presupuesto' }).waitFor();
    assert.equal(await button(page, 'Importar').count(), 0);
    assert.equal(await button(page, 'Exportar').count(), 0);
    assert.equal(await button(page, 'Exportar Excel').count(), 1);
    await button(page, 'Principal').click();
    // Creating a folder is a real unsaved workspace edit; native interchange must wait for Save.
    await button(page, 'Nueva carpeta').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').first().fill('Pendiente');
    await button(dialog, 'Aplicar').click();
    assert(await button(page, 'Importar').isDisabled());
    assert(await button(page, 'Exportar').isDisabled());
    assert.deepEqual(await snapshot(page), twice, 'Una edición sin guardar no modifica SQLite');
    console.log(`Intercambio nativo: archivos reales, cancelación, conflictos, revisiones cerradas, fórmulas y reapertura: ${directory}`);
  } catch (error) {
    console.error('Estado de la interfaz:', await desktop.page.locator('.status-bar').innerText().catch(() => 'sin estado'));
    await desktop.page.screenshot({ path: join(directory, 'failure.png') }).catch(() => {});
    throw error;
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
