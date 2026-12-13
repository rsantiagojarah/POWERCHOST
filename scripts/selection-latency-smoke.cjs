const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedSelectionLatency, instrumentSelection } = require('./selection-latency-fixture.cjs');

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = ratio => Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)].toFixed(2));
  return { median: at(0.5), p95: at(0.95), max: at(1) };
}

async function scenario(large) {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve(`.rsc/qa/selection-${large ? 'large' : 'small'}-`));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    page.setDefaultTimeout(20000);
    await page.setViewportSize({ width: 1536, height: 864 });
    await seedSelectionLatency(page, large);
    const snapshot = () => page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
    const before = await snapshot();
    await instrumentSelection(page);
    const table = page.getByRole('table', { name: 'Partidas del presupuesto' });
    const names = ['Título de rendimiento', 'Subtítulo de rendimiento', ...Array.from({ length: 6 }, (_, i) => `Partida de rendimiento ${i}`)];
    const mouseHoldMs = Number(process.env.POWERCHOST_MOUSE_HOLD_MS || 0);
    for (let repeat = 0; repeat < 4; repeat++) {
      for (const name of names) {
        await table.getByText(name, { exact: true }).click({ delay: mouseHoldMs });
        await page.waitForFunction(() => window.__selectionTiming.records.at(-1)?.domMs !== undefined);
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const selected = table.locator('tr[aria-current="true"]');
        assert((await selected.innerText()).includes(name), 'El clic debe seleccionar la fila indicada');
      }
    }
    const data = await page.evaluate(() => window.__selectionTiming);
    const records = data.records.slice(names.length);
    assert.equal(records.length, names.length * 3);
    assert(!data.commands.some(command => command !== 'load_workspace'), 'Seleccionar no recalcula ni guarda datos');
    assert(await page.getByRole('button', { name: 'Guardar', exact: true }).isDisabled(), 'Seleccionar no marca datos como modificados');
    assert.deepEqual(await snapshot(), before, 'Seleccionar no modifica el presupuesto');
    const report = { scenario: large ? 'large' : 'small', nodes: large ? 4002 : 8, resources: large ? 1001 : 12,
      componentsPerAnalysis: large ? 120 : 5, samples: records.length, mouseHoldMs,
      domMs: stats(records.map(record => record.domMs)), frameMs: stats(records.map(record => record.frameMs)),
      detailNodesAdded: records.reduce((total, record) => total + record.added, 0), commands: data.commands, directory };
    await writeFile(join(directory, 'latency.json'), JSON.stringify({ report, records }, null, 2));
    console.log(JSON.stringify(report));
    const limit = Number(process.env.POWERCHOST_SELECTION_LIMIT_MS || 50);
    assert(report.domMs.p95 <= limit, `p95 clic a selección ${report.domMs.p95} ms supera ${limit} ms`);
    return report;
  } finally { await desktop.close(); }
}

(async () => {
  await scenario(false);
  await scenario(true);
})().catch(error => { console.error(error); process.exitCode = 1; });
