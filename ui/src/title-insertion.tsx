import { useState } from 'react';
import type { BudgetNode, Id } from './model';
import { insertTitle, nodeEditor, type NodeActions } from './node-actions';
import type { TitleCatalogService } from './title-catalog';
import { TitlePicker } from './title-picker';

export function useTitleInsertion(actions: NodeActions, selected: BudgetNode | undefined,
  catalog: TitleCatalogService, inserted: (id: Id) => void) {
  const [context, setContext] = useState<{ parent: Id | null }>();
  const select = (id: Id) => { actions.select(id); inserted(id); };
  const close = () => setContext(undefined);
  function addTitle(subtitle = false) {
    if (actions.budget.status !== 'draft') return;
    const parent = selected?.kind === 'title' ? selected.id : selected?.parent_id;
    if (subtitle && !parent) return;
    setContext({ parent: subtitle ? parent! : null });
  }
  function write() {
    if (!context) return;
    const parent = actions.sub.nodes.find((node) => node.id === context.parent);
    nodeEditor({ ...actions, select, open: (request) => actions.open({ ...request, apply: async (values) => {
      const problem = await request.apply(values);
      if (!problem) close();
      return problem;
    } }) }, actions.budget.analyses, parent, undefined, { subtitle: context.parent !== null });
  }
  return { addTitle, titleDialog: context && <TitlePicker catalog={catalog} subtitle={context.parent !== null}
    open={actions.open} close={close} write={write} accept={(name) => insertTitle({ ...actions, select }, name, context.parent)} /> };
}
