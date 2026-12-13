const { seedLayout } = require('./layout-fixture.cjs');

async function seedSelectionLatency(page, large) {
  await seedLayout(page);
  await page.evaluate(async (large) => {
    const invoke = window.__TAURI__.core.invoke;
    const stored = await invoke('load_workspace');
    const budget = stored.data.projects[0].budgets[0];
    const count = large ? 1000 : 11;
    for (let index = 0; index < count; index++) {
      const id = `latency-resource-${index}`;
      stored.data.resources.push({ id, code: `04-${String(index + 1).padStart(5, '0')}`,
        name: `Insumo de rendimiento ${index}`, unit: 'UND', kind: 'material', unified_index: '04' });
      budget.prices.push({ resource_id: id, amount: '10' });
    }
    for (let index = 0; index < 6; index++) {
      budget.analyses.push({ id: `latency-analysis-${index}`, name: `APU de rendimiento ${index}`, unit: 'm3', productivity: '8',
        components: Array.from({ length: large ? 120 : 5 }, (_, position) => ({
          id: `latency-component-${index}-${position}`, resource_id: `latency-resource-${position}`,
          mode: 'quantity', factor: '1',
        })) });
    }
    const title = (id, code, name, parent_id) => ({ id, code, name, parent_id, kind: 'title', unit: '', quantity: '0', analysis_id: null, measurements: [] });
    budget.sub_budgets[0].nodes = [title('latency-title', '01', 'Título de rendimiento', null),
      title('latency-subtitle', '01.01', 'Subtítulo de rendimiento', 'latency-title'),
      ...Array.from({ length: large ? 4000 : 6 }, (_, index) => ({
        id: `latency-node-${index}`, code: `01.01.${String(index + 1).padStart(5, '0')}`,
        name: `Partida de rendimiento ${index}`, parent_id: 'latency-subtitle', kind: 'item', unit: 'm3', quantity: '1',
        analysis_id: `latency-analysis-${index % 6}`, measurements: [],
      }))];
    await invoke('save_workspace', { expected_revision: stored.revision, data: stored.data });
  }, large);
  await page.reload();
  await page.getByRole('button', { name: 'Subpresupuesto', exact: true }).click();
  await page.getByText('Base local · SQLite', { exact: true }).waitFor();
}

async function instrumentSelection(page) {
  await page.evaluate(() => {
    const state = { records: [], commands: [], pending: null, pointer: 0 };
    window.__selectionTiming = state;
    const invoke = window.__TAURI__.core.invoke;
    window.__TAURI__.core.invoke = (command, args) => { state.commands.push(command); return invoke(command, args); };
    const grid = document.querySelector('.budget-grid');
    function record(event) {
      const row = event.target.closest('tbody tr:not(.spacer)');
      if (!row) return;
      const record = { code: row.cells[0].textContent.trim(), start: state.pointer || event.timeStamp, added: 0, removed: 0 };
      state.records.push(record);
      state.pending = record;
    }
    grid.addEventListener('pointerdown', (event) => {
      state.pointer = event.timeStamp;
      record(event);
    }, true);
    grid.addEventListener('click', (event) => {
      if (!state.pending || state.pending.start !== state.pointer) record(event);
    }, true);
    new MutationObserver(() => {
      const record = state.pending;
      if (!record || record.domMs !== undefined) return;
      const selected = grid.querySelector('tr[aria-current="true"]');
      if (selected?.cells[0].textContent.trim() !== record.code) return;
      record.domMs = performance.now() - record.start;
      requestAnimationFrame(() => { record.frameMs = performance.now() - record.start; });
    }).observe(grid, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    new MutationObserver((changes) => {
      if (!state.pending) return;
      for (const change of changes) {
        state.pending.added += change.addedNodes.length;
        state.pending.removed += change.removedNodes.length;
      }
    }).observe(document.querySelector('.budget-detail'), { childList: true, subtree: true });
  });
}

module.exports = { seedSelectionLatency, instrumentSelection };
