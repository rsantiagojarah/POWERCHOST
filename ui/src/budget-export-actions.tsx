import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PrintAssistant } from './print-assistant';
import type { PrintContext } from './print-assistant-api';

export function BudgetExportActions({ context, disabled, reason, footerError, exportExcel, printPending }: {
  context?: PrintContext;
  disabled: boolean;
  reason?: string;
  footerError?: string | null;
  exportExcel: () => void;
  printPending: (pending: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button disabled={disabled} title={reason} onClick={exportExcel}>Exportar Excel</button>
    <button disabled={!context || disabled || Boolean(footerError)} title={reason || footerError || undefined}
      onClick={() => setOpen(true)}>Asistente para imprimir</button>
    {open && context && createPortal(
      <PrintAssistant context={context} close={() => setOpen(false)} onPending={printPending} />, document.body,
    )}
  </>;
}
