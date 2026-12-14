const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedSelectionLatency } = require('./selection-latency-fixture.cjs');
const tableName = 'Insumos del análisis de precios unitarios';
const areaName = 'Insumos del APU, usa las flechas para seleccionar filas';
const button = (page, name) => page.getByRole('button', { name, exact: true });

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = ratio => Number(sorted[Math.ceil(sorted.length * ratio) - 1].toFixed(2));
  return { median: at(0.5), p95: at(0.95), max: at(1) };
}

async function instrument(page) {
  await page.evaluate(() => {
    const state = { records: [], commands: [], pending: null };
    window.__apuTiming = state;
    const invoke = window.__TAURI__.core.invoke;
    window.__TAURI__.core.invoke = (command, args) => { state.commands.push(command); return invoke(command, args); };
    const table = document.querySelector('.apu-component-grid');
    table.addEventListener('pointerdown', event => {
      const row = event.target.closest('tbody tr');
      if (!row || event.button !== 0 || event.pointerType !== 'mouse') return;
      state.pending = { code: row.cells[0].textContent.trim(), start: event.timeStamp };
      state.records.push(state.pending);
    }, true);
    new MutationObserver(() => {
      const record = state.pending;
      if (!record || record.domMs !== undefined) return;
      const row = table.querySelector('tr[aria-selected="true"]');
      if (row?.cells[0].textContent.trim() !== record.code) return;
      record.domMs = performance.now() - record.start;
      requestAnimationFrame(() => { record.frameMs = performance.now() - record.start; });
    }).observe(table, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  });
}

async function scenario(large) {
  const directory = await mkdtemp(resolve(`.rsc/qa/apu-latency-${large ? 'large' : 'small'}-`));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    page.setDefaultTimeout(20000);
    await page.setViewportSize({ width: 1536, height: 864 });
    await seedSelectionLatency(page, large);
    await page.getByRole('table', { name: 'Partidas del presupuesto', exact: true })
      .getByText('Partida de rendimiento 0', { exact: true }).click();
    const table = page.getByRole('table', { name: tableName, exact: true });
    await table.getByText('Insumo de rendimiento 0', { exact: true }).waitFor();
    const snapshot = () => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const before = await snapshot();
    await instrument(page);
    const held = [];
    const indices = large ? [0, 1, 60, 119] : [0, 1, 2, 3];
    for (let repeat = 0; repeat < 7; repeat++) {
      for (const index of indices) {
        const row = table.getByRole('row').filter({ hasText: `Insumo de rendimiento ${index}` })
          .filter({ has: page.getByText(`Insumo de rendimiento ${index}`, { exact: true }) });
        const cell = row.getByText(`Insumo de rendimiento ${index}`, { exact: true });
        await cell.scrollIntoViewIfNeeded();
        const box = await cell.boundingBox();
        await page.mouse.move(box.x + Math.min(30, box.width / 2), box.y + box.height / 2);
        await page.mouse.down();
        try {
          await page.waitForTimeout(80); // Simula la duración física de una pulsación, no una espera de la aplicación.
          held.push(await row.getAttribute('aria-selected') === 'true');
        } finally { await page.mouse.up(); }
        await page.waitForFunction(() => window.__apuTiming.records.at(-1)?.frameMs !== undefined);
        assert.equal(await row.getAttribute('aria-selected'), 'true', 'El insumo correcto debe estar seleccionado');
        assert.equal(await table.locator('tbody tr[aria-selected="true"]').count(), 1);
      }
    }
    const data = await page.evaluate(() => window.__apuTiming);
    const records = data.records.slice(4);
    assert.equal(records.length, 24);
    assert.deepEqual(data.commands, [], 'Seleccionar insumos no debe invocar cálculos, guardado ni otros comandos');
    assert(await button(page, 'Guardar').isDisabled(), 'Seleccionar no modifica el presupuesto');
    assert.deepEqual(await snapshot(), before);
    const report = { scenario: large ? 'large' : 'small', nodes: large ? 4002 : 8,
      resources: large ? 1001 : 12, components: large ? 120 : 5, samples: records.length, mouseHoldMs: 80,
      selectedBeforeRelease: held.every(Boolean), domMs: stats(records.map(record => record.domMs)),
      frameMs: stats(records.map(record => record.frameMs)), commands: data.commands, directory };
    await writeFile(join(directory, 'latency.json'), JSON.stringify({ report, records }, null, 2));
    console.log(JSON.stringify(report));
    assert(report.selectedBeforeRelease, 'La fila del APU debe seleccionarse antes de soltar el ratón');
    assert(report.domMs.p95 <= 50, `p95 de selección del APU ${report.domMs.p95} ms supera 50 ms`);

    const first = table.getByText('Insumo de rendimiento 0', { exact: true });
    const firstRow = first.locator('..');
    await first.dispatchEvent('pointerdown', { button: 2, pointerType: 'mouse' });
    await first.dispatchEvent('pointerdown', { button: 0, pointerType: 'touch' });
    assert.notEqual(await firstRow.getAttribute('aria-selected'), 'true', 'El botón secundario o comenzar un gesto táctil no seleccionan');
    await first.dispatchEvent('click', { detail: 0 });
    assert.equal(await firstRow.getAttribute('aria-selected'), 'true', 'El clic de asistencia sigue seleccionando');
    await page.getByRole('region', { name: areaName, exact: true }).press('End');
    assert.equal(await table.locator('tbody tr[aria-selected="true"]').count(), 1);
    await page.screenshot({ path: join(directory, 'seleccion.png') });
    return report;
  } finally { await desktop.close(); }
}

(async () => {
  await mkdir('.rsc/qa', { recursive: true });
  await scenario(false);
  await scenario(true);
})().catch(error => { console.error(error); process.exitCode = 1; });
