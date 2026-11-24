import { useEffect, useRef, useState } from 'react';
import { describeError } from './bridge';
import type { OpenDialog } from './dialog';
import { FormulaEditor } from './formula-editor';
import { FormulaResults } from './formula-results';
import { newId, type Budget, type Resource } from './model';
import { calculateFormula, loadFormulaDefinitions, saveFormulaDefinitions, type FormulaDefinition, type FormulaDefinitions,
  type FormulaEntry, type FormulaResult } from './planning-api';

export function FormulaView({ budget, resources, revision, dirty, recalculationPending, onDirty, open }: {
  budget: Budget;
  resources: Resource[];
  revision: number;
  dirty: boolean;
  recalculationPending: boolean;
  onDirty: (value: boolean) => void;
  open: OpenDialog;
}) {
  const [stored, setStored] = useState<FormulaDefinitions>();
  const [selected, setSelected] = useState('');
  const [modified, setModified] = useState(false);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [result, setResult] = useState<FormulaResult>();
  const [retry, setRetry] = useState(0);
  const mounted = useRef(false);
  const current = stored?.entries.find((entry) => entry.id === selected) ?? stored?.entries[0];
  const context = { budget_id: budget.id, expected_revision: revision };
  const disabled = dirty || working || !stored;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (dirty) return;
    let active = true;
    setStored(undefined);
    setResult(undefined);
    setNotice(undefined);
    void loadFormulaDefinitions({ budget_id: budget.id, expected_revision: revision }).then((loaded) => {
      if (active) setStored(loaded);
    }, (error: unknown) => {
      if (active) setNotice({ text: describeError(error), error: true });
    });
    return () => { active = false; };
  }, [budget.id, revision, dirty, retry]);

  function change(entries: FormulaEntry[]) {
    if (!stored) return;
    setStored({ version: stored.version, entries });
    setModified(true);
    onDirty(true);
    setResult(undefined);
    setNotice(undefined);
  }

  function edit(apply: (definition: FormulaDefinition) => void) {
    if (!stored || !current) return;
    const definition = structuredClone(current.definition);
    apply(definition);
    change(stored.entries.map((entry) => entry.id === current.id ? { ...entry, definition } : entry));
  }

  function create() {
    if (!stored) return;
    const entry: FormulaEntry = { id: newId(), definition: {
      name: `Fórmula ${stored.entries.length + 1}`, sub_budget_ids: budget.sub_budgets.map((sub) => sub.id),
      groups: [], monomials: [], overhead_profit_index: null,
    } };
    change([...stored.entries, entry]);
    setSelected(entry.id);
  }

  function remove() {
    if (!current || !stored) return;
    open({
      title: 'Quitar fórmula', description: current.definition.name, danger: true, action: 'Quitar',
      apply: () => { change(stored.entries.filter((entry) => entry.id !== current.id)); setSelected(''); },
    });
  }

  async function perform(action: () => Promise<string | undefined>) {
    if (disabled) return;
    setWorking(true);
    setNotice(undefined);
    try {
      const text = await action();
      if (text) setNotice({ text });
    } catch (error) {
      setNotice({ text: describeError(error), error: true });
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="panel workspace-view formula-page">
      <header className="panel-title"><h2>Fórmula polinómica</h2><span>{budget.name}</span></header>
      <div className="view-tools">
        <label>Fórmula activa <select value={current?.id ?? ''} disabled={disabled || !stored?.entries.length}
          onChange={(event) => { setSelected(event.target.value); setResult(undefined); }}>
          {!stored?.entries.length && <option value="">Sin fórmulas</option>}
          {stored?.entries.map((entry) => <option value={entry.id} key={entry.id}>{entry.definition.name || 'Sin nombre'}</option>)}
        </select></label>
        <button disabled={disabled} onClick={create}>Nueva fórmula</button>
        <button disabled={disabled || !current} onClick={remove}>Quitar fórmula</button>
        <button disabled={disabled || recalculationPending || !current} onClick={() => current && void perform(async () => {
          setResult(undefined);
          setResult(await calculateFormula(context, current.definition));
          return undefined;
        })}>Calcular fórmula</button>
        <button className="primary" disabled={disabled || !modified} onClick={() => stored && void perform(async () => {
          setStored(await saveFormulaDefinitions(context, stored.version, stored.entries));
          setModified(false);
          if (mounted.current) onDirty(false);
          return 'Fórmulas guardadas.';
        })}>Guardar fórmulas</button>
        {recalculationPending && <span role="status">Usa F5 para recalcular los importes.</span>}
        {dirty && <span role="status">Guarda el presupuesto para trabajar con sus fórmulas.</span>}
        {(working || (!dirty && !notice && !stored)) && <span role="status">Procesando…</span>}
        {modified && !working && <span role="status">Cambios de fórmula sin guardar</span>}
        {!dirty && !stored && notice?.error && <button onClick={() => setRetry(retry + 1)}>Reintentar</button>}
        {notice && <span role={notice.error ? 'alert' : 'status'} className={notice.error ? 'error-text' : undefined}>{notice.text}</span>}
      </div>
      <div className="formula-scroll">
        {current ? <FormulaEditor definition={current.definition} budget={budget} resources={resources}
          edit={edit} open={open} disabled={disabled} /> : stored && <p className="empty compact">Agrega una fórmula para el presupuesto.</p>}
        {result && <FormulaResults result={result} currency={budget.currency} />}
      </div>
    </section>
  );
}
