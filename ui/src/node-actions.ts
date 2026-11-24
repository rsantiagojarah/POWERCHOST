import type { Field, OpenDialog } from './dialog';
import { newId, type Analysis, type BudgetNode, type EditBudget, type Id, type SubBudget } from './model';
import { cloneNodes, subtree } from './structure';

export type EditSubBudget = (edit: (sub: SubBudget) => void) => void;

export interface NodeActions {
  sub: SubBudget;
  open: OpenDialog;
  edit: EditSubBudget;
  editBudget: EditBudget;
  select: (id: Id) => void;
}

export function analysisUnitKey(unit: string): string {
  return unit.trim().replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

function nextCode(nodes: BudgetNode[], parentId: Id | null): string {
  const prefix = nodes.find((node) => node.id === parentId)?.code;
  const used = new Set(nodes.map((node) => node.code.toLowerCase()));
  for (let number = 1; ; number++) {
    const suffix = String(number).padStart(2, '0');
    const proposed = prefix ? `${prefix}.${suffix}` : suffix;
    if (!used.has(proposed.toLowerCase())) return proposed;
  }
}

export function insertAnalysisItem(actions: NodeActions, analysis: Analysis, isNew: boolean, selectedId?: Id, before = false) {
  const id = newId();
  actions.editBudget((budget) => {
    if (budget.status !== 'draft') return;
    const target = budget.sub_budgets.find((sub) => sub.id === actions.sub.id);
    if (!target) return;
    const existing = budget.analyses.find((entry) => entry.id === analysis.id);
    if (isNew ? existing : !existing) return;
    const source = existing ?? analysis;
    const selected = target.nodes.find((node) => node.id === selectedId);
    if (before && !selected) return;
    const parent_id = selected?.kind === 'title' && !before ? selected.id : selected?.parent_id ?? null;
    const anchor = before ? selected : selected && subtree(target.nodes, selected.id).at(-1);
    const position = anchor ? target.nodes.indexOf(anchor) + (before ? 0 : 1) : target.nodes.length;

    if (isNew) budget.analyses.push(source);
    target.nodes.splice(position, 0, {
      id, kind: 'item', code: nextCode(target.nodes, parent_id), parent_id,
      name: source.name, unit: source.unit, quantity: '', analysis_id: source.id, measurements: [],
    });
  });
  actions.select(id);
  return id;
}

export function nodeEditor(actions: NodeActions, analyses: Analysis[], selected?: BudgetNode, current?: BudgetNode) {
  const { sub, open, edit, select } = actions;
  const kind = current?.kind ?? 'title';
  const noun = kind === 'title' ? 'título' : 'partida';
  const templates = !current && kind === 'title' ? sub.nodes.filter((node) => node.kind === 'title') : [];
  const subtreeIds = new Set(current ? subtree(sub.nodes, current.id).map((node) => node.id) : []);
  const parent = current ? current.parent_id : selected?.kind === 'title' ? selected.id : selected?.parent_id;
  const fields: Field[] = [
    { name: 'name', label: 'Descripción', value: current?.name, required: templates.length === 0 },
    { name: 'parent_id', label: 'Título superior', value: parent, required: false, options: [
      { value: '', label: 'Nivel raíz' },
      ...sub.nodes.filter((node) => node.kind === 'title' && !subtreeIds.has(node.id))
        .map((node) => ({ value: node.id, label: `${node.code} · ${node.name}` })),
    ] },
    { name: 'code', label: 'Código de ítem', value: current?.code, required: false },
  ];
  if (templates.length) {
    fields.push({ name: 'title_template', label: 'Reutilizar título', required: false, options: [
      { value: '', label: 'Escribir una descripción nueva' },
      ...templates.map((node) => ({ value: node.id, label: `${node.code} · ${node.name}` })),
    ] });
  }
  if (kind === 'item') {
    fields.push({ name: 'unit', label: 'Unidad', value: current?.unit ?? 'm²' });
    if (!current?.measurements.length) {
      fields.push({ name: 'quantity', label: 'Metrado directo', value: current?.quantity ?? '', decimals: 6, required: false });
    }
  }
  open({
    title: current ? `Editar ${noun}` : `Agregar ${noun}`,
    fields,
    apply(values) {
      const parent_id = values.parent_id || null;
      const code = values.code || nextCode(sub.nodes, parent_id);
      const unit = values.unit ?? '';
      const name = values.name || templates.find((node) => node.id === values.title_template)?.name;
      if (!name) return 'Completa la descripción del título.';
      if (sub.nodes.some((node) => node.id !== current?.id && node.code.toLowerCase() === code.toLowerCase())) {
        return 'Ya existe ese código en el subpresupuesto.';
      }
      const linked = analyses.find((analysis) => analysis.id === current?.analysis_id);
      if (linked && current && analysisUnitKey(current.unit) !== analysisUnitKey(unit)) {
        return 'Cambia la unidad desde Editar Datos del análisis vinculado.';
      }
      const node: BudgetNode = {
        id: current?.id ?? newId(), kind, name, parent_id, code, unit,
        quantity: values.quantity ?? current?.quantity ?? '0', analysis_id: current?.analysis_id ?? null,
        measurements: current?.measurements ?? [],
      };
      edit((target) => {
        const existing = target.nodes.find((item) => item.id === node.id);
        if (existing) Object.assign(existing, node);
        else target.nodes.push(node);
      });
      select(node.id);
    },
  });
}

export function removeNode(actions: NodeActions, node: BudgetNode) {
  const descendants = subtree(actions.sub.nodes, node.id);
  const ids = new Set(descendants.map((item) => item.id));
  actions.open({
    title: 'Quitar del presupuesto', action: 'Quitar', danger: true,
    description: descendants.length > 1 ? `Se quitarán ${node.name} y sus ${descendants.length - 1} filas.` : `Se quitará ${node.name}.`,
    apply: () => actions.edit((current) => { current.nodes = current.nodes.filter((item) => !ids.has(item.id)); }),
  });
}

export function pasteNodes(actions: NodeActions, copied: BudgetNode[], rootId: Id, parentId?: Id | null) {
  const cloned = cloneNodes(copied, parentId);
  const rootIndex = copied.findIndex((node) => node.id === rootId);
  if (rootIndex < 0) return;
  const ordered = [cloned[rootIndex], ...cloned.filter((_, index) => index !== rootIndex)];
  const codes = new Set(actions.sub.nodes.map((node) => node.code.toLowerCase()));
  const rootCode = nextCode(actions.sub.nodes, parentId ?? null);
  const oldCode = copied[rootIndex].code;
  for (const candidate of ordered) {
    const original = candidate.code;
    let code = original === oldCode ? rootCode : original.startsWith(`${oldCode}.`) ? `${rootCode}${original.slice(oldCode.length)}` : original;
    for (let suffix = 2; codes.has(code.toLowerCase()); suffix++) code = `${original}-${suffix}`;
    candidate.code = code;
    codes.add(code.toLowerCase());
  }
  actions.editBudget((budget) => {
    const target = budget.sub_budgets.find((sub) => sub.id === actions.sub.id);
    if (!target) return;
    const units = new Map(budget.analyses.map(({ id, unit }) => [id, unit]));
    for (const node of ordered) {
      const unit = node.analysis_id ? units.get(node.analysis_id) : undefined;
      if (unit && analysisUnitKey(unit) !== analysisUnitKey(node.unit)) node.unit = unit;
    }
    target.nodes.push(...ordered);
  });
  actions.select(ordered[0].id);
}
