const assert = require('node:assert/strict');
const { readFile, realpath } = require('node:fs/promises');
const { dirname, basename, join, resolve } = require('node:path');

async function checkCalendarFiles(page, directory) {
  const folder = await realpath(directory);
  assert.equal(dirname(folder), await realpath(resolve('target')));
  assert.match(basename(folder), /^qa-programacion-[a-z0-9]+$/i);
  const modes = ['value', 'hh', 'resources', 'quantities', 'mixed'];
  for (const kind of modes) {
    const path = join(folder, kind + '.xlsx');
    const report = await page.evaluate(async ({ kind, path }) => {
      const invoke = window.__TAURI__.core.invoke;
      const { data, revision } = await invoke('load_workspace');
      const project = data.projects[0];
      const budget = project.budgets[0];
      if (budget.id !== 'demo-budget' || project.id !== 'demo') throw Error('Se requiere la sesión de prueba.');
      const ctx = { budget_id: budget.id, expected_revision: revision };
      const plan = await invoke('load_plan', ctx);
      const options = { ...plan.preferences.settings, mode: 'theory', period_days: 30 };
      const args = { ...ctx, options, kind, expected_version: plan.version };
      const report = await invoke('plan_report', args);
      const grid = { ...report, curve: false, curve_series_count: 0, project: project.name, budget: budget.name,
        location: project.location, client: project.client, date: project.settings?.cost_date ?? '' };
      await invoke('export_planning_grid', { grid, path });
      const repeated = await invoke('plan_report', args);
      if (JSON.stringify(repeated) !== JSON.stringify(report)) throw Error('El informe cambió sin modificar los datos.');
      return report;
    }, { kind, path });
    assert.deepEqual(report.periods.map(p => p.days), [30, 30, 10]);
    assert(report.rows.every(row => row.cells.length === report.columns.length));
    // El 1 de marzo es el día 60. Queda en el segundo corte teórico y en el tercer mes.
    if (kind === 'value') assert.deepEqual(report.percent, ['50.00', '75.00', '100.00']);
    if (kind === 'resources' || kind === 'quantities') {
      assert.deepEqual(report.columns.slice(0, 6), ['Código', 'Descripción', 'Unidad', 'Cantidad', 'Precio', 'Parcial']);
      assert(report.rows.some(row => row.kind === 'resource'));
    }
    assert.equal((await readFile(path)).subarray(0, 2).toString(), 'PK');
  }
}

async function checkInvalidation(page) {
  const state = await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { data, revision } = await invoke('load_workspace');
    const ctx = { budget_id: 'demo-budget', expected_revision: revision };
    const before = await invoke('load_plan', ctx);
    const args = { ...ctx, expected_version: before.version };
    const preferences = { ...before.preferences, crews: { node0: 2 } };
    const next = await invoke('save_plan', { ...args, preferences });
    const rejects = async (name, params) => {
      try { await invoke(name, params); return false; } catch { return true; }
    };
    return {
      stale: next.stale, span: [next.reading.start, next.reading.finish], duration: next.times[0].duration,
      staleWrite: await rejects('save_plan', { ...args, preferences }),
      blocked: await rejects('plan_report', { ...args, expected_version: next.version, kind: 'value', options: preferences.settings }),
      preserved: JSON.stringify(data) === JSON.stringify((await invoke('load_workspace')).data),
    };
  });
  assert.deepEqual(state, { stale: true, span: ['2026-01-01', '2026-03-11'], duration: 27,
    staleWrite: true, blocked: true, preserved: true });
}

module.exports = { checkCalendarFiles, checkInvalidation };
