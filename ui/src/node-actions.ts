import type { Field, OpenDialog } from './dialog';
import { newId, type Analysis, type Budget, type BudgetNode, type EditBudget, type Id, type SubBudget } from './model';
import { cloneNodes, subtree, visibleTree } from './structure';

export type EditSubBudget = (edit: (sub: SubBudget) => void) => void;

export interface NodeActions {
  budget: Budget;
  sub: SubBudget;
  open: OpenDialog;
  edit: EditSubBudget;
  editBudget: EditBudget;
  select: (id: Id) => void;
}

export function insertTitle(actions: NodeActions, name: string, parentId: Id | null): string | void {
  if (actions.budget.status !== 'draft') return 'Selecciona una revisión en borrador.';
  if (!name.trim()) return 'Completa la descripción del título.';
  if (parentId && !actions.sub.nodes.some((node) => node.id === parentId && node.kind === 'title')) {
    return 'El título superior ya no existe.';
  }
  const id = newId();
  actions.editBudget((budget) => {
    const target = budget.sub_budgets.find((sub) => sub.id === actions.sub.id);
    if (budget.status !== 'draft' || !target || (parentId && !target.nodes.some((node) => node.id === parentId && node.kind === 'title'))) return;
    target.nodes.push({ id, kind: 'title', code: nextCode(budget, target.nodes, parentId), name: name.trim(),
      parent_id: parentId, unit: '', quantity: '0', analysis_id: null, measurements: [] });
  });
  actions.select(id);
}

export function analysisUnitKey(unit: string): string {
  return unit.trim().replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

function rootNodes(budget: Budget): BudgetNode[] {
  return budget.sub_budgets.flatMap(({ nodes }) => nodes.filter(({ parent_id }) => !parent_id));
}

function availableCode(used: ReadonlySet<string>, prefix?: string, start = 1n): string {
  for (let number = start; ; number++) {
    const suffix = String(number).padStart(2, '0');
    const proposed = prefix ? `${prefix}.${suffix}` : suffix;
    if (!used.has(proposed.toLowerCase())) return proposed;
  }
}

export function nextCode(budget: Budget, nodes: BudgetNode[], parentId: Id | null): string {
  const prefix = parentId ? nodes.find((node) => node.id === parentId)?.code : undefined;
  let start = 1n;
  if (!parentId && budget.consecutive_items) {
    for (const { code } of rootNodes(budget)) {
      if (!/^\d+$/.test(code)) continue;
      const current = BigInt(code);
      if (current >= start) start = current + 1n;
    }
  }
  return availableCode(new Set(nodes.map(({ code }) => code.toLowerCase())), prefix, start);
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
      id, kind: 'item', code: nextCode(budget, target.nodes, parent_id), parent_id,
      name: source.name, unit: source.unit, quantity: '', analysis_id: source.id, measurements: [],
    });
  });
  actions.select(id);
  return id;
}

export function nodeEditor(actions: NodeActions, analyses: Analysis[], selected?: BudgetNode, current?: BudgetNode,
  options: { subtitle?: boolean } = {}) {
  const { budget, sub, open, edit, select } = actions;
  if (budget.status !== 'draft') return;
  const kind = current?.kind ?? 'title';
  const requireParent = !current && Boolean(options.subtitle);
  const subtitle = kind === 'title' && (current ? Boolean(current.parent_id) : requireParent);
  const noun = kind === 'title' ? subtitle ? 'subtítulo' : 'título' : 'partida';
  const templates = !current && kind === 'title' ? sub.nodes.filter((node) => node.kind === 'title') : [];
  const subtreeIds = new Set(current ? subtree(sub.nodes, current.id).map((node) => node.id) : []);
  const proposedParent = selected?.kind === 'title' ? selected.id : selected?.parent_id;
  const parent = current ? current.parent_id : requireParent ? proposedParent : null;
  const fields: Field[] = [
    { name: 'name', label: 'Descripción', value: current?.name, required: templates.length === 0 },
    { name: 'parent_id', label: 'Título superior', value: parent, required: requireParent, options: [
      ...(requireParent ? [] : [{ value: '', label: 'Nivel raíz' }]),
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
      if (requireParent && !sub.nodes.some((node) => node.id === parent_id && node.kind === 'title')) {
        return 'Selecciona un título superior para el subtítulo.';
      }
      const code = values.code || nextCode(budget, sub.nodes, parent_id);
      const unit = values.unit ?? '';
      const name = values.name || templates.find((node) => node.id === values.title_template)?.name;
      if (!name) return 'Completa la descripción del título.';
      const matchesCode = (node: BudgetNode) => node.id !== current?.id && node.code.toLowerCase() === code.toLowerCase();
      if (sub.nodes.some(matchesCode)) {
        return 'Ya existe ese código en el subpresupuesto.';
      }
      const newRootCode = !current || current.parent_id || current.code.toLowerCase() !== code.toLowerCase();
      if (budget.consecutive_items && !parent_id && newRootCode && rootNodes(budget).some(matchesCode)) {
        return 'Ya existe ese código de nivel raíz en otro subpresupuesto de la revisión.';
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

function pastedCode(original: string, oldRoot: string, newRoot: string, used: ReadonlySet<string>): string {
  const tail = original.startsWith(`${oldRoot}.`) ? original.slice(oldRoot.length) : undefined;
  let code = original === oldRoot ? newRoot : tail ? `${newRoot}${tail}` : original;
  for (let suffix = 2; used.has(code.toLowerCase()); suffix++) code = `${original}-${suffix}`;
  return code;
}

export function pasteNodes(actions: NodeActions, copied: BudgetNode[], rootId: Id, parentId?: Id | null) {
  const rootIndex = copied.findIndex((node) => node.id === rootId);
  if (rootIndex < 0) return;
  const cloned = cloneNodes(copied);
  const root = cloned[rootIndex];
  actions.editBudget((budget) => {
    if (budget.status !== 'draft') return;
    const target = budget.sub_budgets.find((sub) => sub.id === actions.sub.id);
    if (!target) return;
    const ordered = budget.consecutive_items ? visibleTree(cloned, new Set()).map(({ node }) => node)
      : [root, ...cloned.filter((node) => node !== root)];
    const used = new Set(target.nodes.map(({ code }) => code.toLowerCase()));
    const rootCode = nextCode(budget, target.nodes, parentId ?? null);
    const assignedCodes = new Map<Id, string>();
    const units = new Map(budget.analyses.map(({ id, unit }) => [id, unit]));
    for (const node of ordered) {
      const parent_id = node.parent_id ?? parentId ?? null;
      const code = node === root ? rootCode : budget.consecutive_items
        ? availableCode(used, assignedCodes.get(parent_id ?? ''))
        : pastedCode(node.code, root.code, rootCode, used);
      used.add(code.toLowerCase());
      assignedCodes.set(node.id, code);
      const unit = node.analysis_id ? units.get(node.analysis_id) : undefined;
      target.nodes.push({ ...node, code, parent_id, unit: unit && analysisUnitKey(unit) !== analysisUnitKey(node.unit) ? unit : node.unit });
    }
  });
  actions.select(root.id);
}
