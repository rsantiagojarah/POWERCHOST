const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');
const { changeDecimal } = require('./inline-edit.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const desktop = await openDesktop(await mkdtemp(resolve('.rsc/qa/catalogo-error-')));
  try {
    const { page } = desktop;
    await seedLayout(page);
    await button(page, 'Subpresupuesto').click();
    await changeDecimal(page, 'Metrado de Excavación A', '27');
    const before = await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      await invoke('update_title_catalog', { expected_revision: stored.revision,
        action: { kind: 'create', id: 'external', name: 'Otra instancia' } });
      return invoke('load_workspace');
    });
    await button(page, '＋ Título').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de títulos', exact: true });
    await button(picker, 'Nuevo').click();
    const form = page.getByRole('dialog', { name: 'Nuevo título del catálogo', exact: true });
    await form.getByLabel('Descripción', { exact: true }).fill('No debe guardarse');
    await button(form, 'Aplicar').click();
    await form.getByRole('alert').filter({ hasText: 'desactualizada' }).waitFor();
    assert.equal(await form.getByLabel('Descripción', { exact: true }).inputValue(), 'No debe guardarse');
    await button(form, 'Cancelar').click();
    await button(picker, 'Cancelar').click();
    assert.equal(await button(page, 'Metrado de Excavación A').innerText(), '27');
    assert(await button(page, 'Guardar').isEnabled());
    assert.deepEqual(await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace')), before);
    console.log('Conflicto visible, ficha sin confirmar y borrador pendiente conservado.');
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
