async function seedLayout(page) {
  await page.evaluate(async () => {
    const invoke = window.__TAURI__.core.invoke;
    const { revision, data } = await invoke('load_workspace');
    const resource = { id: 'layout-resource', code: '00001', name: 'Operario de prueba', unit: 'hh', kind: 'labor', unified_index: '47' };
    const analysis = (id, name, factor) => ({ id, name, unit: 'm3', productivity: '8', components: [
      { id: `${id}-component`, resource_id: resource.id, mode: 'quantity', factor },
    ] });
    const item = (id, name, quantity, analysis_id) => ({ id, name, kind: 'item', code: `01.${id === 'layout-a' ? '01' : '02'}`,
      unit: 'm3', quantity, analysis_id, parent_id: null, measurements: [] });
    const budget = { id: 'layout-budget', name: 'Revisión de prueba', currency: 'PEN', status: 'draft', workday_hours: '8',
      sub_budgets: [
        { id: 'layout-sub-a', name: '01 Infraestructura', nodes: [item('layout-a', 'Excavación A', '2', 'layout-analysis-a'),
          item('layout-b', 'Excavación B', '3', 'layout-analysis-a')] },
        { id: 'layout-sub-b', name: '02 Arquitectura', nodes: [item('layout-c', 'Partida de arquitectura', '4', 'layout-analysis-b')] },
      ], prices: [{ resource_id: resource.id, amount: '10' }], analyses: [analysis('layout-analysis-a', 'Análisis A', '1'),
        analysis('layout-analysis-b', 'Análisis B', '2')], footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' } };
    data.folders = [{ id: 'layout-folder', name: 'Edificaciones', parent_id: null },
      { id: 'layout-child', name: 'Sector norte', parent_id: 'layout-folder' },
      { id: 'layout-empty', name: 'Carpeta vacía', parent_id: null }];
    data.resources = [resource];
    const closed = structuredClone(budget);
    closed.id = 'layout-closed'; closed.name = 'Revisión cerrada'; closed.status = 'closed';
    for (const entry of closed.analyses) {
      entry.id += '-closed';
      for (const component of entry.components) component.id += '-closed';
    }
    for (const sub of closed.sub_budgets) {
      sub.id += '-closed';
      for (const node of sub.nodes) { node.id += '-closed'; node.analysis_id += '-closed'; }
    }
    data.projects = [{ id: 'layout-project', name: 'Obra de disposición', client: '', location: '', folder_id: 'layout-child',
      budgets: [budget, closed] }];
    await invoke('save_workspace', { expected_revision: revision, data });
  });
  await page.reload();
  await page.getByRole('table', { name: 'Obras guardadas' }).waitFor();
}

module.exports = { seedLayout };
