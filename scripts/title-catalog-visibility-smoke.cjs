const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const desktop = await openDesktop(await mkdtemp(resolve('.rsc/qa/catalogo-visible-')));
  try {
    const { page } = desktop;
    await seedLayout(page);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      stored.data.catalogs.titles = { next_code: 101, entries: Array.from({ length: 100 }, (_, i) => ({
        id: `title-${i}`, code: String(i + 1).padStart(5, '0'), name: `Título de prueba ${i}`,
      })) };
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    await button(page, '＋ Título').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de títulos', exact: true });
    await button(picker, 'Nuevo').click();
    const form = page.getByRole('dialog', { name: 'Nuevo título del catálogo', exact: true });
    await form.getByLabel('Descripción', { exact: true }).fill('Nueva entrada visible');
    await button(form, 'Aplicar').click();
    await form.waitFor({ state: 'hidden' });
    assert.equal(await picker.getByRole('cell', { name: 'Nueva entrada visible', exact: true }).count(), 1,
      'La entrada nueva debe renderizarse dentro de la lista virtualizada');
    assert((await picker.locator('tr[aria-current="true"]').innerText()).includes('Nueva entrada visible'));
    const selected = picker.locator('tr[aria-current="true"]');
    assert(await selected.isVisible());
    await picker.getByLabel('Descripción', { exact: true }).fill('prueba 99');
    await button(picker, 'Editar datos').click();
    const edit = page.getByRole('dialog', { name: 'Editar título del catálogo', exact: true });
    await edit.getByLabel('Descripción', { exact: true }).fill('Último título editado');
    await button(edit, 'Aplicar').click();
    await edit.waitFor({ state: 'hidden' });
    assert((await selected.innerText()).includes('Último título editado'));
    await picker.locator('.title-catalog-scroll').focus();
    await page.keyboard.press('Home');
    assert((await selected.innerText()).startsWith('00001'));
    await page.keyboard.press('End');
    assert((await selected.innerText()).includes('Nueva entrada visible'));
    await page.keyboard.press('Enter');
    await picker.waitFor({ state: 'hidden' });
    console.log('Alta/edición visibles, Home/End/Enter y lista virtualizada verificados.');
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
