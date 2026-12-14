import { useState } from 'react';
import { newId, type Budget, type Id, type Project, type SubBudget } from './model';
import type { ProjectActions } from './project-actions';
import { copySub, moveSub, pasteProject, pasteSub, projectPasteError, subPasteError, type BrowserClipboard } from './project-transfers';

export function useBrowserClipboard() {
  const [value, set] = useState<BrowserClipboard>();
  const [message, notify] = useState('');
  return { value, set, message, notify };
}
export type BrowserClipboardState = ReturnType<typeof useBrowserClipboard>;

export function ProjectTransferTools({ actions, active, folder, clipboard, reveal }: {
  actions: ProjectActions; active?: Project; folder: Id; clipboard: BrowserClipboardState; reveal: (folder: Id) => void;
}) {
  function prepare(cut: boolean) {
    if (!active) return;
    clipboard.set(cut ? { kind: 'project', mode: 'cut', id: active.id, name: active.name } :
      { kind: 'project', mode: 'copy', project: structuredClone(active) });
    clipboard.notify(`${active.name}: ${cut ? 'lista para mover a otra carpeta' : 'lista para pegar una copia'}.`);
  }
  function paste() {
    const clip = clipboard.value;
    if (!clip || clip.kind !== 'project') return;
    const problem = projectPasteError(actions.data, clip, folder);
    if (problem) { clipboard.notify(problem); return; }
    const id = clip.mode === 'cut' ? clip.id : newId();
    actions.mutate(data => { pasteProject(data, clip, folder, id); });
    actions.select({ project: id });
    reveal(folder);
    if (clip.mode === 'cut') clipboard.set(undefined);
    clipboard.notify(clip.mode === 'cut' ? 'Obra movida. Guarda para conservar el cambio.' : 'Obra copiada. Guarda para conservar la copia.');
  }
  return <>
    <button disabled={!active} aria-label={active ? `Copiar obra ${active.name}` : 'Copiar obra'} onClick={() => prepare(false)}>Copiar</button>
    <button disabled={!active} aria-label={active ? `Cortar obra ${active.name}` : 'Cortar obra'} onClick={() => prepare(true)}>Cortar</button>
    <button disabled={clipboard.value?.kind !== 'project'} aria-label="Pegar obra" onClick={paste}>Pegar</button>
  </>;
}

export function SubTransferTools({ actions, active, budget, sub, clipboard }: {
  actions: ProjectActions; active?: Project; budget?: Budget; sub?: SubBudget; clipboard: BrowserClipboardState;
}) {
  const index = budget?.sub_budgets.findIndex(entry => entry.id === sub?.id) ?? -1;
  const editable = budget?.status === 'draft';
  function move(direction: number) {
    if (!active || !budget || !sub || !editable) return;
    actions.mutate(data => {
      const current = data.projects.find(entry => entry.id === active.id)?.budgets.find(entry => entry.id === budget.id);
      if (current) moveSub(current, sub.id, direction);
    });
  }
  function paste() {
    if (!active || !budget || !clipboard.value) return;
    const problem = subPasteError(actions.data, clipboard.value, budget);
    if (problem) { clipboard.notify(problem); return; }
    const id = newId(), clip = clipboard.value;
    actions.mutate(data => { pasteSub(data, clip, active.id, budget.id, id); });
    actions.select({ project: active.id, budget: budget.id, sub: id });
    clipboard.notify('Subpresupuesto copiado con APU independientes. Se conservan los precios existentes del destino.');
  }
  return <>
    <button disabled={!editable || index <= 0} aria-label={sub ? `Subir subpresupuesto ${sub.name}` : 'Subir subpresupuesto'} onClick={() => move(-1)}>↑ Subir</button>
    <button disabled={!editable || index < 0 || index === (budget?.sub_budgets.length ?? 0) - 1}
      aria-label={sub ? `Bajar subpresupuesto ${sub.name}` : 'Bajar subpresupuesto'} onClick={() => move(1)}>↓ Bajar</button>
    <hr />
    <button disabled={!budget || !sub} aria-label={sub ? `Copiar subpresupuesto ${sub.name}` : 'Copiar subpresupuesto'} onClick={() => {
      if (budget && sub) { clipboard.set(copySub(budget, sub)); clipboard.notify(`${sub.name}: listo para pegar una copia.`); }
    }}>Copiar</button>
    <button disabled={!editable || clipboard.value?.kind !== 'sub'} aria-label="Pegar subpresupuesto" onClick={paste}>Pegar</button>
  </>;
}
