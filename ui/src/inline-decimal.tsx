import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

interface InlineDecimalProps {
  value: string;
  label: string;
  onCommit?: (value: string) => void;
  decimals?: number;
  allowEmpty?: boolean;
  positive?: boolean;
  editOnClick?: boolean;
  format?: (value: string) => string;
  emptyLabel?: string;
}

export function readDecimal(value: string, decimals: number): string | null {
  const normalized = value.trim().replace(',', '.');
  const fraction = decimals > 0 ? `(?:\\.\\d{1,${decimals}})?` : '';
  return new RegExp(`^(?:0|[1-9]\\d{0,17})${fraction}$`).test(normalized) ? normalized : null;
}

export function InlineDecimal({
  value, label, onCommit, decimals = 6, allowEmpty = false, positive = false, editOnClick = false, format, emptyLabel = '???',
}: InlineDecimalProps) {
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const errorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const shown = value ? format?.(value) ?? value : emptyLabel;

  useEffect(() => {
    if (draft !== null && input.current && document.activeElement !== input.current) {
      input.current.focus();
      input.current.select();
    } else if (draft === null && restoreFocus.current) {
      restoreFocus.current = false;
      button.current?.focus();
    }
  }, [draft]);

  function finish(focus: boolean) {
    restoreFocus.current = focus;
    setDraft(null);
    setError('');
  }

  function editKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter') {
      const next = draft?.trim() ?? '';
      const normalized = !next && allowEmpty ? '' : readDecimal(next, decimals);
      if (normalized === null || (positive && !/[1-9]/.test(normalized))) {
        setError(positive ? 'Ingresa un valor mayor que cero.' : `Usa un número con hasta ${decimals} decimales.`);
        return;
      }
      if (normalized !== value) onCommit?.(normalized);
    }
    finish(true);
  }

  if (!onCommit) return <span className="inline-decimal-value" title={shown}>{shown}</span>;
  if (draft !== null) {
    return (
      <span className="inline-decimal-editor">
        <input ref={input} type="text" inputMode="decimal" value={draft} aria-label={label} maxLength={26}
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} title={error || label}
          onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
          onChange={(event) => { setDraft(event.target.value); setError(''); }}
          onBlur={() => finish(false)} onKeyDown={editKey} />
        {error && <span className="sr-only" id={errorId} role="alert">{error}</span>}
      </span>
    );
  }
  return (
    <button ref={button} type="button" className="inline-decimal" aria-label={label}
      title={`${label}: ${shown} · ${editOnClick ? 'Clic' : 'Doble clic'} o F2 para editar`}
      onClick={(event) => {
        if (editOnClick || event.detail === 0) setDraft(value);
      }}
      onDoubleClick={(event) => { event.stopPropagation(); setDraft(value); }}
      onKeyDown={(event) => { if (event.key === 'F2') { event.preventDefault(); setDraft(value); } }}>
      {shown}
    </button>
  );
}
