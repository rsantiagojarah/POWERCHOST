const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { resolve, join } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedSelectionLatency, instrumentSelection } = require('./selection-latency-fixture.cjs');
const { completeCatalogSample } = require('./title-catalog-timing.cjs');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const negative = process.argv.includes('--negative');
const p95 = values => [...values].sort((a, b) => a - b)[Math.ceil(values.length * .95) - 1];

async function main() {
  await mkdir('.rsc/qa', { recursive: true });
  const directory = await mkdtemp(resolve('.rsc/qa/catalogo-latencia-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await page.setViewportSize({ width: 1536, height: 864 });
    await seedSelectionLatency(page, true);
    await page.evaluate(async () => {
      const invoke = window.__TAURI__.core.invoke;
      const stored = await invoke('load_workspace');
      stored.data.catalogs.titles = { next_code: 10001, entries: Array.from({ length: 10000 }, (_, i) => ({
        id: `catalog-${i}`, code: String(i + 1).padStart(5, '0'), name: `TÍTULO DE RENDIMIENTO ${i}`,
      })) };
      await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
    });
    await page.reload();
    await button(page, 'Subpresupuesto').click();
    await page.getByText('Base local · SQLite', { exact: true }).waitFor();
    await instrumentSelection(page);
    const names = ['Título de rendimiento', 'Subtítulo de rendimiento', ...Array.from({ length: 6 }, (_, i) => `Partida de rendimiento ${i}`)];
    const budgetTable = page.getByRole('table', { name: 'Partidas del presupuesto' });
    for (let repeat = 0; repeat < 4; repeat++) for (const name of names) {
      await budgetTable.getByText(name, { exact: true }).click({ delay: 60 });
      await page.waitForFunction(() => window.__selectionTiming.records.at(-1)?.frameMs !== undefined);
      assert((await budgetTable.locator('tr[aria-current="true"]').innerText()).includes(name));
    }
    const budgetTiming = await page.evaluate(() => window.__selectionTiming);
    assert.equal(budgetTiming.records.slice(8).length, 24);
    assert.deepEqual(budgetTiming.commands, []);
    await button(page, '＋ Título').click();
    const picker = page.getByRole('dialog', { name: 'Buscador de títulos', exact: true });
    await picker.getByRole('cell', { name: 'TÍTULO DE RENDIMIENTO 0', exact: true }).waitFor();
    await page.addScriptTag({ content: `window.__completeCatalogSample = ${completeCatalogSample.toString()};` });
    await page.evaluate((negative) => {
      const dialog = document.querySelector('.title-picker');
      const state = { filters: [], selections: [], commands: [], pending: null };
      const queries = ['rendimiento titulo', 'titulo rendimiento 1'];
      const expected = Object.fromEntries(queries.map(query => {
        const words = query.split(' ');
        const matches = Array.from({ length: 10000 }, (_, i) => i).filter(i =>
          words.every(word => `titulo de rendimiento ${i}`.includes(word)));
        return [query, { count: matches.length, codes: matches.slice(0, 80).map(i => String(i + 1).padStart(5, '0')) }];
      }));
      window.__catalogTiming = state;
      const invoke = window.__TAURI__.core.invoke;
      window.__TAURI__.core.invoke = (command, args) => { state.commands.push(command); return invoke(command, args); };
      dialog.addEventListener('input', (event) => {
        if (event.target.type !== 'search') return;
        const record = { kind: 'filter', start: performance.now(), value: event.target.value,
          expected: expected[event.target.value] };
        state.pending = record;
        state.filters.push(record);
        if (negative) { const until = performance.now() + 100; while (performance.now() < until) {} }
      }, true);
      dialog.addEventListener('pointerdown', (event) => {
        const row = event.target.closest('tbody tr:not(.spacer)');
        if (!row || row.getAttribute('aria-current') === 'true') return;
        const record = { kind: 'select', start: performance.now(), value: row.cells[0].textContent };
        state.pending = record;
        state.selections.push(record);
      }, true);
      new MutationObserver(() => {
        const record = state.pending;
        if (!record || record.ms !== undefined) return;
        const selected = dialog.querySelector('tbody tr[aria-current="true"]');
        const rows = [...dialog.querySelectorAll('tbody tr:not(.spacer)')];
        const omitted = [...dialog.querySelectorAll('tbody .spacer td')].reduce((sum, td) => sum + parseFloat(td.style.height) / 28, 0);
        window.__completeCatalogSample(record, { selectedCode: selected?.cells[0].textContent,
          count: rows.length + omitted, codes: rows.map(row => row.cells[0].textContent) },
          () => performance.now(), fn => requestAnimationFrame(fn));
      }).observe(dialog, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current'] });
    }, negative);
    const field = picker.getByLabel('Descripción', { exact: true });
    for (let i = 0; i < 28; i++) {
      await field.fill(i % 2 ? 'rendimiento titulo' : 'titulo rendimiento 1');
      await page.waitForFunction(() => window.__catalogTiming.filters.at(-1)?.frameMs !== undefined);
    }
    await field.fill('rendimiento titulo');
    for (let i = 0; i < 28; i++) {
      const name = `TÍTULO DE RENDIMIENTO ${i % 2 ? 1 : 2}`;
      const cell = picker.getByRole('cell', { name, exact: true });
      const box = await cell.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForFunction(() => window.__catalogTiming.selections.at(-1)?.frameMs !== undefined);
      assert((await picker.locator('tr[aria-current="true"]').innerText()).includes(name), 'Selección antes de soltar el ratón');
      await page.mouse.up();
    }
    const timing = await page.evaluate(() => window.__catalogTiming);
    const report = { negative, entries: 10000, nodes: 4002, samples: 24,
      budgetP95: p95(budgetTiming.records.slice(8).map(r => r.domMs)),
      budgetFrameP95: p95(budgetTiming.records.slice(8).map(r => r.frameMs)),
      filterP95: p95(timing.filters.slice(4, 28).map(r => r.ms)),
      filterFrameP95: p95(timing.filters.slice(4, 28).map(r => r.frameMs)),
      selectionP95: p95(timing.selections.slice(4, 28).map(r => r.ms)),
      selectionFrameP95: p95(timing.selections.slice(4, 28).map(r => r.frameMs)), commands: timing.commands };
    assert.equal(timing.filters.slice(4, 28).length, 24);
    assert.equal(timing.selections.slice(4, 28).length, 24);
    assert.deepEqual(timing.commands, [], 'Filtrar y seleccionar no invoca base ni cálculo');
    for (const records of [timing.filters.slice(4, 28), timing.selections.slice(4, 28), budgetTiming.records.slice(8)]) {
      assert.equal(records.length, 24);
      assert(records.every(r => Number.isFinite(r.frameMs)), 'Cada muestra conserva la siguiente oportunidad de pintado');
    }
    await writeFile(join(directory, 'latency.json'), JSON.stringify({ report, timing, budgetTiming }, null, 2));
    console.log(JSON.stringify({ ...report, directory }));
    assert(report.filterP95 <= 50, `Filtrado p95 ${report.filterP95} ms supera 50 ms`);
    assert(report.selectionP95 <= 50, `Selección p95 ${report.selectionP95} ms supera 50 ms`);
    assert(report.budgetP95 <= 50, `Selección del presupuesto p95 ${report.budgetP95} ms supera 50 ms`);
    await picker.getByLabel('Descripción', { exact: true }).press('ArrowDown');
    assert((await picker.locator('tr[aria-current="true"]').innerText()).includes('TÍTULO DE RENDIMIENTO 2'));
    await picker.getByLabel('Descripción', { exact: true }).press('Escape');
    await picker.waitFor({ state: 'hidden' });
    assert(await button(page, 'Guardar').isDisabled());
  } finally { await desktop.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
