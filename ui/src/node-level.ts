import type { Budget, BudgetNode, Id } from './model';
import { moveNode, subtree, visibleTree } from './structure';

export function moveNodeOrder(budget: Budget, subId: Id, id: Id, direction: number): boolean {
  const sub = budget.sub_budgets.find((entry) => entry.id === subId);
  if (budget.status !== 'draft' || !sub || !moveNode(sub.nodes, id, direction)) return false;
  sub.nodes = numberNodes(budget, subId, sub.nodes);
  return true;
}

export function levelDestination(nodes: BudgetNode[], id: Id, inward: boolean): Id | null | undefined {
  const selected = nodes.find((node) => node.id === id);
  if (!selected) return undefined;
  if (!inward) {
    const parent = nodes.find((node) => node.id === selected.parent_id && node.kind === 'title');
    return parent ? parent.parent_id ?? null : undefined;
  }
  const siblings = nodes.filter((node) => (node.parent_id ?? null) === (selected.parent_id ?? null));
  const previous = siblings[siblings.indexOf(selected) - 1];
  return previous?.kind === 'title' ? previous.id : undefined;
}

export function changeNodeLevel(budget: Budget, subId: Id, id: Id, inward: boolean): boolean {
  const sub = budget.sub_budgets.find((entry) => entry.id === subId);
  if (budget.status !== 'draft' || !sub) return false;
  const destination = levelDestination(sub.nodes, id, inward);
  if (destination === undefined) return false;
  const selected = sub.nodes.find((node) => node.id === id)!;
  const ordered = visibleTree(sub.nodes, new Set()).map(({ node }) => node);
  const moving = new Set(subtree(sub.nodes, id).map((node) => node.id));
  const block = ordered.filter((node) => moving.has(node.id)).map((node) =>
    node.id === id ? { ...node, parent_id: destination } : node);
  const remaining = ordered.filter((node) => !moving.has(node.id));
  const anchor = inward ? destination! : selected.parent_id!;
  const position = remaining.findIndex((node) => node.id === anchor) + subtree(remaining, anchor).length;
  remaining.splice(position, 0, ...block);
  sub.nodes = numberNodes(budget, subId, remaining);
  return true;
}

export function numberNodes(budget: Budget, subId: Id, nodes: BudgetNode[], rootStart = 1n): BudgetNode[] {
  const reserved = new Set(budget.consecutive_items ? budget.sub_budgets.filter((entry) => entry.id !== subId)
    .flatMap(({ nodes }) => nodes.filter((node) => !node.parent_id).map((node) => node.code.toLowerCase())) : []);
  const sequences = new Map<Id | null, bigint>();
  const codes = new Map<Id, string>();
  return nodes.map((node) => {
    const parent = node.parent_id ?? null;
    let number = sequences.get(parent) ?? (parent ? 1n : rootStart);
    const suffix = () => String(number).padStart(2, '0');
    if (!parent) while (reserved.has(suffix())) number++;
    const code = parent ? `${codes.get(parent)}.${suffix()}` : suffix();
    sequences.set(parent, number + 1n);
    codes.set(node.id, code);
    return { ...node, code };
  });
}
