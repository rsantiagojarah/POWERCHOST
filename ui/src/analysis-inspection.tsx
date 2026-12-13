import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { BudgetNode } from './model';

export function AnalysisInspection({ item, close, children }: { item: BudgetNode; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="modal analysis-inspection" aria-labelledby={title}
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="analysis-inspection-body">
      <header className="panel-title"><h2 id={title}>Análisis de costos</h2><span>{item.code} · {item.name}</span>
        <button type="button" className="close-inspection" onClick={close}>Cerrar análisis</button></header>
      {children}
    </div>
  </dialog>;
}
