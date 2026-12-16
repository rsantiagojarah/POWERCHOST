import { useState } from 'react';
import type { OpenDialog } from './dialog';
import { newId, type Budget, type EditBudget, type Id } from './model';
import { activeAnalysisPath, cycleAncestors, wouldCreateCycle } from './subanalysis';

export function useSubanalysis(budget: Budget, root: Id | null | undefined, edit: EditBudget, open: OpenDialog) {
  const [path, setPath] = useState<Id[]>([]);
  const active = activeAnalysisPath(budget.analyses, root, path);
  const analysis = budget.analyses.find(entry => entry.id === active.at(-1));
  function enter(id: Id) { if (analysis?.components.some(c => c.sub_analysis_id === id)) setPath([...active.slice(1), id]); }
  function back() { setPath(active.slice(1, -1)); }
  function create() {
    if (!analysis) return;
    const parentId = analysis.id;
    open({ title: 'Nueva subpartida', action: 'Crear e insertar', fields: [
      { name: 'name', label: 'Descripción' }, { name: 'unit', label: 'Unidad' },
      { name: 'productivity', label: 'Rendimiento por jornada', value: '1', decimals: 6 },
      { name: 'factor', label: 'Cantidad', value: '1', decimals: 6 },
    ], apply: ({ name, unit, productivity, factor }) => {
      if (!/[1-9]/.test(productivity)) return 'El rendimiento debe ser mayor que cero.';
      const id = newId();
      edit(current => {
        const parent = current.analyses.find(a => a.id === parentId);
        if (!parent) return;
        current.analyses.push({ id, name, unit, productivity, components: [] });
        parent.components.push({ id: newId(), resource_id: '', sub_analysis_id: id, mode: 'quantity', factor });
      });
    } });
  }
  function insert() {
    if (!analysis) return;
    const forbidden = cycleAncestors(budget.analyses, analysis.id);
    const choices = budget.analyses.filter(child => !forbidden.has(child.id));
    if (!choices.length) {
      open({ title: 'Insertar subpartida', description: 'No hay otro APU disponible. Los análisis que crearían una referencia circular no se pueden seleccionar.',
        action: 'Entendido', apply: () => {} });
      return;
    }
    const choiceIds = new Set(choices.map(child => child.id));
    const byId = new Map(choices.map(child => [child.id, child]));
    const nodes = budget.sub_budgets.flatMap(sub => sub.nodes.filter(node => node.kind === 'item' &&
      node.analysis_id && choiceIds.has(node.analysis_id)));
    const used = new Set(nodes.map(node => node.analysis_id));
    const options = [...nodes.map(node => ({ value: node.analysis_id!, label: `${node.code} · ${node.name} (${byId.get(node.analysis_id!)!.unit})` })),
      ...choices.filter(child => !used.has(child.id)).map(child => ({ value: child.id,
        label: `APU ${child.code ?? '(Auto)'} · ${child.name} (${child.unit})` }))];
    open({ title: 'Insertar subpartida', action: 'Insertar', fields: [
      { name: 'analysis', label: 'Partida o análisis', options },
      { name: 'factor', label: 'Cantidad', value: '1', decimals: 6 },
    ], apply: ({ analysis: id, factor }) => {
      const parentId = analysis.id;
      if (wouldCreateCycle(budget.analyses, parentId, id)) return 'La subpartida crearía una referencia circular.';
      edit(current => {
        const parent = current.analyses.find(a => a.id === parentId);
        if (!parent || !current.analyses.some(a => a.id === id) || wouldCreateCycle(current.analyses, parentId, id)) return;
        parent.components.push({ id: newId(), resource_id: '', sub_analysis_id: id, mode: 'quantity', factor });
      });
    } });
  }
  return { analysis, path: active, enter, back, insert, create };
}
