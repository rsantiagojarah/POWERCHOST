const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const snapshot = page => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/principal-distribucion-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    const before = await snapshot(page);
    const projects = page.getByRole('region', { name: 'Proyectos', exact: true });
    const subs = page.getByRole('region', { name: 'Subpresupuestos', exact: true });
    assert.equal(await subs.getByRole('combobox', { name: 'Revisión', exact: true }).count(), 0,
      'La administración de revisiones debe salir de la barra de subpresupuestos');
    const table = page.getByRole('table', { name: 'Subpresupuestos de la revisión' });
    const first = table.getByRole('row').filter({ has: page.getByText('01 Infraestructura', { exact: true }) });
    const second = table.getByRole('row').filter({ has: page.getByText('02 Arquitectura', { exact: true }) });
    await first.getByRole('cell').filter({ hasText: /^PEN 50.00$/ }).first().waitFor();
    await second.getByRole('cell').filter({ hasText: /^PEN 80.00$/ }).first().waitFor();
    await page.getByLabel('Resumen de costos de la revisión').getByText('130.00', { exact: true }).last().waitFor();
    const geometry = [];
    for (const size of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 960, height: 620 }]) {
      await page.setViewportSize(size);
      const rect = async locator => { const r = await locator.boundingBox(); assert(r); return r; };
      const top = await rect(projects);
      const lower = await rect(subs);
      const a = await rect(projects.getByRole('table', { name: 'Obras guardadas' }));
      const b = await rect(table);
      const sideA = await rect(projects.getByRole('complementary', { name: 'Acciones de la obra seleccionada' }));
      const sideB = await rect(subs.getByRole('complementary', { name: 'Acciones del subpresupuesto seleccionado' }));
      assert(top.y + top.height <= lower.y && Math.abs(top.x - lower.x) < 1);
      assert(sideA.x >= a.x + a.width - 1 && sideB.x >= b.x + b.width - 1);
      assert(Math.abs(sideA.x - sideB.x) < 1, 'Laterales derechos alineados');
      for (const scope of [projects, subs]) {
        const toolbar = scope.getByRole('toolbar').first();
        const r = await rect(toolbar);
        const rows = await rect(scope.getByRole('table'));
        assert(r.y + r.height <= rows.y + 1, 'Las acciones locales están encima de cada tabla');
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      geometry.push({ size, top, lower, sideA, sideB });
      await page.screenshot({ path: join(directory, `principal-${size.width}.png`) });
    }
    await page.evaluate(() => {
      window.__principalCommands = [];
      const invoke = window.__TAURI__.core.invoke;
      window.__TAURI__.core.invoke = (command, args) => { window.__principalCommands.push(command); return invoke(command, args); };
    });
    await second.getByRole('cell').first().click();
    await subs.getByRole('button', { name: 'Abrir subpresupuesto 02 Arquitectura', exact: true }).waitFor();
    await button(subs.getByRole('toolbar'), 'Editar subpresupuesto 02 Arquitectura').click();
    await button(page.getByRole('dialog', { name: 'Editar subpresupuesto', exact: true }), 'Cancelar').click();
    await first.getByRole('cell').first().click();
    assert.deepEqual(await page.evaluate(() => window.__principalCommands), [], 'Seleccionar/cancelar no recalcula ni guarda');
    await first.getByText('01 Infraestructura', { exact: true }).dblclick();
    await page.getByRole('table', { name: 'Partidas del presupuesto' }).waitFor();
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    assert(await button(subs.getByRole('toolbar'), 'Nuevo subpresupuesto').isDisabled());
    assert(await button(subs.getByRole('toolbar'), /Editar subpresupuesto/).isDisabled());
    assert.deepEqual(await snapshot(page), before);
    await writeFile(join(directory, 'geometry.json'), JSON.stringify(geometry, null, 2));
    console.log(`Principal: distribución, costos y acciones verificadas: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
