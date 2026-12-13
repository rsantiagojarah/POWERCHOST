const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedSelectionLatency } = require('./selection-latency-fixture.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/selection-response-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 1536, height: 864 });
    await seedSelectionLatency(page, false);
    const snapshot = () => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const before = await snapshot();
    const table = page.getByRole('table', { name: 'Partidas del presupuesto' });
    async function press(name, field) {
      const row = table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
      const target = field ? button(row, field) : row.getByText(name, { exact: true });
      const code = await row.getByRole('cell').first().innerText();
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      try {
        await page.waitForFunction((code) => {
          const selected = document.querySelector('.budget-grid tr[aria-current="true"]');
          return selected?.cells[0].textContent.trim() === code.trim();
        }, code, { timeout: 1000 });
        assert.equal(await row.getAttribute('aria-current'), 'true', 'La fila se resalta antes de soltar el ratón');
        if (name.startsWith('Partida de rendimiento ')) {
          const index = name.split(' ').at(-1);
          assert((await page.locator('.budget-detail .apu-details > strong').innerText()).startsWith(`APU de rendimiento ${index}`),
            'El detalle debe corresponder a la selección nueva antes de soltar el ratón');
        }
      } finally { await page.mouse.up(); }
    }
    for (const name of ['Título de rendimiento', 'Subtítulo de rendimiento', 'Partida de rendimiento 0', 'Partida de rendimiento 1']) {
      await press(name);
    }
    await press('Partida de rendimiento 0', 'Metrado de Partida de rendimiento 0');
    await press('Partida de rendimiento 1', 'Precio unitario de Partida de rendimiento 1');
    await page.getByLabel('Presupuesto, usa las flechas para seleccionar partidas', { exact: true }).focus();
    await page.keyboard.press('F2');
    const editor = page.getByRole('dialog', { name: 'Editar partida', exact: true });
    assert.equal(await editor.getByLabel('Descripción', { exact: true }).inputValue(), 'Partida de rendimiento 1');
    await button(editor, 'Cancelar').click();
    await button(table, 'Contraer Título de rendimiento').click();
    await button(table, 'Expandir Título de rendimiento').click();
    assert((await table.locator('tr[aria-current="true"]').innerText()).includes('Partida de rendimiento 1'),
      'Expandir o contraer no cambia la selección');
    await press('Título de rendimiento');
    const target = table.getByText('Subtítulo de rendimiento', { exact: true });
    await target.dispatchEvent('pointerdown', { pointerType: 'mouse', button: 2, isPrimary: true });
    assert((await table.locator('tr[aria-current="true"]').innerText()).includes('Título de rendimiento'), 'Botón secundario no selecciona');
    await target.dispatchEvent('pointerdown', { pointerType: 'touch', button: 0, isPrimary: true });
    assert((await table.locator('tr[aria-current="true"]').innerText()).includes('Título de rendimiento'), 'Comenzar un desplazamiento táctil no selecciona');
    await target.dispatchEvent('click', { button: 0, detail: 0 });
    assert((await table.locator('tr[aria-current="true"]').innerText()).includes('Subtítulo de rendimiento'), 'Clic accesible conserva el comportamiento');
    const area = page.getByLabel('Presupuesto, usa las flechas para seleccionar partidas', { exact: true });
    await area.focus();
    await area.press('ArrowDown');
    assert((await table.locator('tr[aria-current="true"]').innerText()).includes('Partida de rendimiento 0'));
    await button(page, 'Principal').click();
    await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
    await button(page, 'Subpresupuesto').click();
    await press('Excavación B');
    assert(await button(page.getByRole('complementary', { name: 'Inserción de filas' }), 'Editar').isDisabled());
    assert.deepEqual(await snapshot(), before, 'Seleccionar no modifica datos ni revisiones cerradas');
    assert(await button(page, 'Guardar').isDisabled());
    console.log(`Selección al presionar, clic accesible, teclado y revisión cerrada verificados. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
