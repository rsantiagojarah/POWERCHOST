const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));

async function secondWork(page) {
  await button(page, 'Copiar obra Obra de disposición').click();
  await button(page, 'Pegar obra').click();
  await button(page.getByRole('toolbar', { name: 'Herramientas de proyectos' }), 'Editar datos').click();
  const copy = page.getByRole('dialog', { name: 'Editar obra' });
  await copy.getByLabel('Nombre de la obra', { exact: true }).fill('Obra secundaria');
  await button(copy, 'Aplicar').click();
  await button(page, 'Guardar').click();
  await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const saved = await invoke('load_workspace');
    const budget = saved.data.projects.find(project => project.name === 'Obra secundaria').budgets[0];
    budget.currency = 'USD';
    budget.prices[0].amount = '20';
    await invoke('save_workspace', { expected_revision: saved.revision, data: saved.data });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Obra de disposición').click();
  await page.getByRole('row').filter({ hasText: 'Obra secundaria' }).getByText('USD 260.00', { exact: true }).waitFor();
}

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/principal-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    await secondWork(page);
    const before = await snapshot(page);
    const summary = page.getByLabel('Resumen de costos de la revisión');
    await summary.locator('dd').last().getByText('130.00', { exact: true }).waitFor();
    const search = page.getByRole('searchbox', { name: 'Buscar obras' });
    await search.fill('no existe esta obra');
    await page.getByText('No hay obras que coincidan con la búsqueda.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('table', { name: 'Obras guardadas' }).getByRole('row').count(), 1);
    await search.fill('disposición');
    await button(page, 'Obra de disposición').waitFor();
    await search.fill('0001');
    await button(page, 'Obra de disposición').waitFor();
    assert.equal(await page.getByRole('table', { name: 'Obras guardadas' }).getByRole('row').count(), 2);
    await search.fill('');
    await button(page, 'Carpeta vacía').click();
    await page.getByText('No hay obras en esta carpeta.', { exact: true }).waitFor();
    assert(await button(page.getByRole('toolbar', { name: 'Herramientas de proyectos' }), 'Editar datos').isDisabled());
    await button(page, 'Todas las carpetas').click();
    await button(page, 'Obra de disposición').click();
    const tools = page.getByRole('toolbar', { name: 'Herramientas de proyectos' });
    await button(tools, 'Editar datos').click();
    const edit = page.getByRole('dialog', { name: 'Editar obra', exact: true });
    assert.equal(await edit.getByLabel('Nombre de la obra', { exact: true }).inputValue(), 'Obra de disposición');
    await button(edit, 'Cancelar').click();
    await button(page, 'Copiar obra Obra de disposición').click();
    assert(await button(page, 'Pegar obra').isEnabled());
    await button(page, 'Obra de disposición').dblclick();
    await page.getByRole('table', { name: 'Partidas del presupuesto' }).getByText('Excavación A', { exact: true }).waitFor();
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    assert(await button(page, 'Editar revisión').isDisabled());
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-budget');
    const geometry = [];
    for (const size of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 960, height: 620 }]) {
      await page.setViewportSize(size);
      const metrics = await page.evaluate(() => {
        const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
        return { viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
          nav: rect('.main-tabs'), folders: rect('.project-folders'), projects: rect('.works-panel'), subs: rect('.sub-budgets-panel') };
      });
      assert(metrics.nav.width <= 50, 'Las pestañas deben dejar espacio a los proyectos');
      assert(metrics.folders.x < metrics.projects.x && metrics.projects.y + metrics.projects.height <= metrics.subs.y,
        'Carpetas a la izquierda, proyectos encima de subpresupuestos');
      assert(metrics.pageWidth <= metrics.viewport + 1, 'La pantalla no debe desbordarse horizontalmente');
      for (const control of [search, button(tools, 'Nuevo'), button(tools, 'Editar datos'), page.getByRole('combobox', { name: 'Revisión', exact: true })]) {
        const rect = await control.boundingBox();
        assert(rect && rect.x >= 0 && rect.x + rect.width <= size.width + 1 && rect.y + rect.height <= size.height + 1,
          'Los controles deben quedar dentro de la ventana');
      }
      geometry.push({ ...size, ...metrics });
      await page.screenshot({ path: join(directory, `principal-${size.width}.png`) });
      if (size.width === 1440) {
        const html = await page.evaluate(() => {
          const copy = document.documentElement.cloneNode(true);
          copy.querySelectorAll('script, link[rel="modulepreload"]').forEach(element => element.remove());
          return `<!doctype html>${copy.outerHTML}`;
        });
        await writeFile(join(directory, 'principal-inspection.html'), html);
      }
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await button(page, 'Obra de disposición').waitFor();
    assert.deepEqual(await snapshot(page), before, 'Buscar, seleccionar y cancelar conserva la base y su revisión');
    await writeFile(join(directory, 'geometry.json'), JSON.stringify(geometry, null, 2));
    console.log(`Principal comprobada con SQLite aislado. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
