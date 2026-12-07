import { useEffect, useRef, useState } from 'react';

export function useWorkCloseConfirmation(pending: boolean, busy: boolean) {
  const [closeConfirmation, setCloseConfirmation] = useState(false);
  const closeState = useRef({ pending, busy });
  closeState.current = { pending, busy };

  useEffect(() => {
    const currentWindow = window.__TAURI__?.window?.getCurrentWindow();
    if (!currentWindow) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void currentWindow.onCloseRequested((event) => {
      if (closeState.current.busy || closeState.current.pending) {
        event.preventDefault();
        if (!closeState.current.busy) setCloseConfirmation(true);
      }
    }).then((stop) => { if (disposed) stop(); else unlisten = stop; }).catch(console.error);
    return () => { disposed = true; unlisten?.(); };
  }, []);

  return { closeConfirmation, dismissCloseConfirmation: () => setCloseConfirmation(false) };
}
