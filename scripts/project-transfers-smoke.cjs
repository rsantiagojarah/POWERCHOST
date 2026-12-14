const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/project-transfers-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 1440, height: 900 });
    await seedLayout(page);
    await page.getByText('Base local · SQLite', { exact: true }).waitFor();
    const before = await snapshot(page);
    const projects = page.getByRole('complementary', { name: 'Acciones de la obra seleccionada', exact: true });
    const subs = page.getByRole('complementary', { name: 'Acciones del subpresupuesto seleccionado', exact: true });
    assert(await button(projects, 'Pegar obra').isDisabled());
    assert(await button(subs, 'Pegar subpresupuesto').isDisabled());
    assert(await button(subs, 'Subir subpresupuesto 01 Infraestructura').isDisabled());
    await page.evaluate(() => {
      window.__transferCalls = [];
      const invoke = window.__TAURI__.core.invoke;
      window.__TAURI__.core.invoke = (command, args) => { window.__transferCalls.push(command); return invoke(command, args); };
    });
    await button(projects, 'Copiar obra Obra de disposición').click();
    await button(projects, 'Pegar obra').waitFor({ state: 'visible' });
    assert(await button(page, 'Guardar').isDisabled());
    assert.deepEqual(await page.evaluate(() => window.__transferCalls), [], 'Copiar no recalcula ni guarda');
    await button(page, 'Subpresupuesto').click();
    await button(page, 'Principal').click();
    assert(await button(projects, 'Pegar obra').isEnabled(), 'El portapapeles conserva contenido al cambiar de vista');
    await button(page, 'Carpeta vacía').click();
    await button(projects, 'Pegar obra').click();
    await button(page, 'Obra de disposición (copia)').waitFor();
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const copied = await snapshot(page);
    const copy = copied.data.projects.find(project => project.name === 'Obra de disposición (copia)');
    assert.equal(copy.folder_id, 'layout-empty');
    assert.deepEqual(copied.data.projects.find(project => project.id === 'layout-project'), before.data.projects[0]);
    assert.notEqual(copy.budgets[0].analyses[0].id, 'layout-analysis-a');
    assert(copy.budgets.every(budget => budget.status === 'draft'));
    await button(projects, 'Cortar obra Obra de disposición (copia)').click();
    assert(await button(page, 'Guardar').isDisabled(), 'Cortar conserva la obra hasta pegar');
    await button(page, 'Edificaciones').click();
    await button(projects, 'Pegar obra').click();
    await button(page, 'Obra de disposición (copia)').waitFor();
    assert(await button(projects, 'Pegar obra').isDisabled(), 'Pegar consume el corte');
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const moved = await snapshot(page);
    assert.deepEqual(moved.data.projects.find(project => project.id === copy.id), { ...copy, folder_id: 'layout-folder' });
    await button(page, 'Todas las carpetas').click();
    await button(page, 'Obra de disposición').click();
    const table = page.getByRole('table', { name: 'Subpresupuestos de la revisión' });
    await button(subs, 'Copiar subpresupuesto 01 Infraestructura').click();
    assert(await button(page, 'Guardar').isDisabled());
    await button(subs, 'Pegar subpresupuesto').click();
    await button(table, '01 Infraestructura (copia)').waitFor();
    await button(subs, 'Subir subpresupuesto 01 Infraestructura (copia)').click();
    assert.deepEqual(await table.locator('tbody .sub-budget-name').allTextContents(),
      ['01 Infraestructura', '01 Infraestructura (copia)', '02 Arquitectura']);
    await button(subs, 'Bajar subpresupuesto 01 Infraestructura (copia)').click();
    assert(await button(table, '01 Infraestructura (copia)').getAttribute('aria-pressed') === 'true');
    assert(await button(subs, 'Bajar subpresupuesto 01 Infraestructura (copia)').isDisabled());
    await button(page, 'Guardar').click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    const saved = await snapshot(page), budget = saved.data.projects.find(project => project.id === 'layout-project').budgets[0];
    const duplicate = budget.sub_budgets.at(-1);
    assert.equal(duplicate.nodes.length, 2);
    assert.equal(duplicate.nodes[0].analysis_id, duplicate.nodes[1].analysis_id);
    assert.notEqual(duplicate.nodes[0].analysis_id, 'layout-analysis-a');
    assert.equal(budget.analyses.length, 3);
    assert.deepEqual(budget.analyses.find(analysis => analysis.id === 'layout-analysis-a'), before.data.projects[0].budgets[0].analyses[0]);
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    assert(await button(subs, 'Pegar subpresupuesto').isDisabled());
    assert(await button(subs, 'Subir subpresupuesto 01 Infraestructura').isDisabled());
    assert(await button(subs, 'Bajar subpresupuesto 01 Infraestructura').isDisabled());
    assert(await button(subs, 'Copiar subpresupuesto 01 Infraestructura').isEnabled());
    await page.reload();
    await table.waitFor();
    assert.deepEqual(await snapshot(page), saved, 'Guardar y reabrir conserva todas las operaciones');
    for (const size of [{ width: 1920, height: 1080 }, { width: 960, height: 620 }]) {
      await page.setViewportSize(size);
      for (const side of [projects, subs]) {
        const metrics = await side.evaluate(element => ({ width: element.clientWidth, scrollWidth: element.scrollWidth, height: element.clientHeight, scrollHeight: element.scrollHeight }));
        assert(metrics.scrollWidth <= metrics.width + 1 && metrics.scrollHeight <= metrics.height + 1,
          `Todas las opciones deben caber en el lateral: ${JSON.stringify({ size, metrics })}`);
      }
      for (const side of [projects, subs]) for (const action of await side.getByRole('button').all()) {
        await action.scrollIntoViewIfNeeded();
        const box = await action.boundingBox();
        assert(box && box.x >= 0 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1, 'Las acciones quedan accesibles en la ventana');
      }
      await page.screenshot({ path: join(directory, `principal-${size.width}.png`) });
    }
    for (const kind of ['client', 'location']) {
      async function catalogEntry(insert) {
        await page.evaluate(async ({ kind, insert }) => {
          const invoke = window.__TAURI__.core.invoke, saved = await invoke('load_workspace');
          const work = saved.data.projects.find(project => project.id === 'layout-project');
          work.name = insert ? 'Obra de disposición' : 'Obra de disposición actualizada';
          work.settings ||= {};
          work.settings[`${kind}_id`] = insert ? 'temporary-entry' : null;
          const key = kind === 'client' ? 'clients' : 'locations';
          saved.data.catalogs ||= { clients: [], locations: [] };
          saved.data.catalogs.locations_seeded = true; // Catálogo moderno: el guard de compatibilidad no repone entradas eliminadas.
          saved.data.catalogs[key] = saved.data.catalogs[key].filter(entry => entry.id !== 'temporary-entry');
          if (insert) saved.data.catalogs[key].push(kind === 'client'
            ? { id: 'temporary-entry', code: 'TMP', name: 'Temporal' }
            : { id: 'temporary-entry', code: 'TMP', department: 'D', province: 'P', district: 'Distrito' });
          await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
        }, { kind, insert });
      }
      await catalogEntry(true);
      await page.reload();
      await button(page, 'Obra de disposición').click();
      await button(projects, 'Copiar obra Obra de disposición').click();
      await catalogEntry(false);
      await button(page, 'Volver a abrir').click();
      await button(page, 'Obra de disposición actualizada').waitFor();
      const checkpoint = await snapshot(page);
      assert(!checkpoint.data.catalogs[kind === 'client' ? 'clients' : 'locations'].some(entry => entry.id === 'temporary-entry'),
        'La prueba debe retirar realmente la referencia del catálogo guardado');
      await button(page, 'Carpeta vacía').click();
      await button(projects, 'Pegar obra').click();
      await page.getByRole('status').filter({ hasText: kind === 'client' ? 'El cliente' : 'La ubicación' }).waitFor();
      assert(await button(page, 'Guardar').isDisabled(), 'Una referencia de catálogo ausente no crea una obra inválida');
      assert.deepEqual(await snapshot(page), checkpoint);
    }
    console.log(`Copiar/cortar/pegar obra, ordenar/copiar subpresupuestos, cierre y reapertura: PASS ${directory}`);
  } catch (error) {
    console.error(JSON.stringify({ directory, statuses: await desktop.page.getByRole('status').allTextContents(),
      scripts: await desktop.page.locator('script[src]').evaluateAll(entries => entries.map(entry => entry.src)) }));
    await desktop.page.screenshot({ path: join(directory, 'failure.png') });
    throw error;
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
