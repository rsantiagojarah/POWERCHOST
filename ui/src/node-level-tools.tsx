import { useState } from 'react';
import type { BudgetNode, Id } from './model';
import type { NodeActions } from './node-actions';
import { changeNodeLevel, levelDestination, moveNodeOrder } from './node-level';
import { orderNeighbor } from './structure';

export function useNodeLevel(actions: NodeActions, selected: BudgetNode | undefined, reveal: (id: Id) => void) {
  const [levelVersion, setVersion] = useState(0);
  const editable = actions.budget.status === 'draft';
  const canIncrease = editable && Boolean(selected && levelDestination(actions.sub.nodes, selected.id, true) !== undefined);
  const canReduce = editable && Boolean(selected && levelDestination(actions.sub.nodes, selected.id, false) !== undefined);
  const canUp = editable && Boolean(selected && orderNeighbor(actions.sub.nodes, selected.id, -1));
  const canDown = editable && Boolean(selected && orderNeighbor(actions.sub.nodes, selected.id, 1));
  function changeLevel(inward: boolean): boolean {
    if (!selected || !(inward ? canIncrease : canReduce)) return false;
    actions.editBudget((current) => { changeNodeLevel(current, actions.sub.id, selected.id, inward); });
    setVersion((value) => value + 1);
    reveal(selected.id);
    return true;
  }
  function changeOrder(direction: number): boolean {
    if (!selected || !(direction === -1 ? canUp : direction === 1 && canDown)) return false;
    actions.editBudget((current) => { moveNodeOrder(current, actions.sub.id, selected.id, direction); });
    setVersion((value) => value + 1);
    reveal(selected.id);
    return true;
  }
  return { changeLevel, changeOrder, canUp, canDown, levelVersion, levelTools: <>
    <div className="tool-separator" />
    <button disabled={!canIncrease} title="Aumentar nivel · Tab / Alt+Derecha · Mover dentro del título anterior"
      aria-label="→ Aumentar nivel" aria-keyshortcuts="Tab Alt+ArrowRight" onClick={() => changeLevel(true)}>→ Tabular</button>
    <button disabled={!canReduce} title="Reducir nivel · Mayús+Tab / Alt+Izquierda · Mover fuera del título superior"
      aria-label="← Reducir nivel" aria-keyshortcuts="Shift+Tab Alt+ArrowLeft" onClick={() => changeLevel(false)}>← Tabular inv.</button>
  </> };
}
