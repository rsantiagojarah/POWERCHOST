import { useEffect } from 'react';
import type { useWorkspace } from './workspace';

export function HistoryControls({ workspace, disabled }: {
  workspace: ReturnType<typeof useWorkspace>;
  disabled: boolean;
}) {
  const { canUndo, canRedo, travel, busy } = workspace;
  const blocked = disabled || Boolean(busy);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (blocked || event.defaultPrevented || event.isComposing || event.altKey ||
        !(event.ctrlKey || event.metaKey) || document.querySelector('dialog[open]')) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && (key !== 'y' || event.shiftKey)) return;
      event.preventDefault();
      travel(key === 'y' || event.shiftKey ? 'future' : 'past');
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [blocked, travel]);

  return <>
    <button type="button" disabled={blocked || !canUndo} title="Deshacer (Ctrl+Z)" aria-label="Deshacer"
      aria-keyshortcuts="Control+Z" onClick={() => travel('past')}>
      <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3 2 8l5 5M2 8h10a5 5 0 0 1 5 5v3" /></svg>
    </button>
    <button type="button" disabled={blocked || !canRedo} title="Rehacer (Ctrl+Y o Ctrl+Mayús+Z)" aria-label="Rehacer"
      aria-keyshortcuts="Control+Y Control+Shift+Z" onClick={() => travel('future')}>
      <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m13 3 5 5-5 5m5-5H8a5 5 0 0 0-5 5v3" /></svg>
    </button>
  </>;
}
