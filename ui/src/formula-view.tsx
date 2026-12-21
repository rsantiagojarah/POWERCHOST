import { useEffect, useMemo, useRef, useState } from 'react';
import { describeError } from './bridge';
import type { OpenDialog } from './dialog';
import { FormulaEditor } from './formula-editor';
import { FormulaPrint } from './formula-print';
import { adaptStructure } from './formula-structure';
import { FormulaTree, loadCodes, nextCode, ScopePicker, scopeIds } from './formula-scope';
import { newId, type Budget, type Project, type ProjectCatalogs, type Resource } from './model';
import { calculateFormula, exportFormula, loadFormulaDefinitions, saveFormulaDefinitions, type FormulaDefinition,
  type FormulaDefinitions, type FormulaEntry, type FormulaResult } from './planning-api';
import { prepareUnifiedIndexCatalogs } from './unified-indices';
import './styles/formula.css';

export function FormulaView({ budget, data: { resources, catalogs }, project, revision, dirty, recalculationPending, onDirty, open }: {
  budget: Budget; project?: Project; data: { resources: Resource[]; catalogs?: ProjectCatalogs };
  revision: number; dirty: boolean; recalculationPending: boolean;
  onDirty: (value: boolean) => void; open: OpenDialog;
}) {
  const [stored, setStored] = useState<FormulaDefinitions>();
  const [selected, setSelected] = useState('');
  const [sub, setSub] = useState('');
  const [picker, setPicker] = useState(false);
  const [print, setPrint] = useState<'fórmula' | 'agrupamiento'>();
  const [modified, setModified] = useState(false);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [calculation, setCalculation] = useState<{ entry: FormulaEntry; result?: FormulaResult; error?: string }>();
  const [retry, setRetry] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const mounted = useRef(false);
  const current = stored?.entries.find(e => e.id === selected) ?? stored?.entries[0];
  const context = useMemo(() => ({ budget_id: budget.id, expected_revision: revision }), [budget.id, revision]);
  const disabled = dirty || working || !stored;
  const unassigned = current?.definition.explicit_scope && current.definition.sub_budget_ids.length === 0;
  const blocked = dirty || recalculationPending || Boolean(unassigned);
  const valid = !blocked && calculation?.entry === current ? calculation : undefined;
  const result = valid?.result;
  const names = useMemo<Record<string, string>>(() => Object.fromEntries(
    (prepareUnifiedIndexCatalogs(catalogs).unified_indices ?? []).map(i => [i.code, i.name])), [catalogs]);
  const overhead = current?.definition.overhead_profit_index ?? '';
  const options = [...new Set([...Object.keys(names), ...resources.map(r => r.unified_index?.trim() ?? ''), overhead])]
    .filter(Boolean).sort();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (dirty) return;
    let active = true;
    setStored(undefined);
    setCalculation(undefined);
    setNotice(undefined);
    void loadFormulaDefinitions(context).then((loaded) => {
      if (active) setStored(loadCodes(loaded));
    }, (error: unknown) => {
      if (active) setNotice({ text: describeError(error), error: true });
    });
    return () => { active = false; };
  }, [context, dirty, retry]);

  useEffect(() => {
    if (!current || blocked) return;
    let active = true;
    setCalculation(undefined);
    void calculateFormula(context, current.definition).then(
      result => { if (active) setCalculation({ entry: current, result }); },
      error => { if (active) setCalculation({ entry: current, error: describeError(error) }); });
    return () => { active = false; };
  }, [context, current, blocked, refresh]);

  function select(id: string, subId = '') {
    setSelected(id);
    setSub(subId);
    setNotice(undefined);
  }

  function change(entries: FormulaEntry[]) {
    if (disabled) return;
    setStored({ version: stored.version, entries });
    setModified(true);
    onDirty(true);
    setNotice(undefined);
  }

  function edit(apply: (definition: FormulaDefinition) => void, code = current?.code) {
    if (!stored || !current || !code) return;
    const definition = structuredClone(current.definition);
    apply(definition);
    change(stored.entries.map(entry => entry === current ? { ...entry, code, definition } : entry));
  }

  function create() {
    if (!stored) return;
    const code = nextCode(stored.entries);
    open({
      title: 'Nueva fórmula',
      fields: [
        { name: 'code', label: 'Código (Auto)', value: code, readOnly: true },
        { name: 'name', label: 'Descripción' },
      ],
      apply({ name }) {
        const entry: FormulaEntry = { id: newId(), code, definition: {
          name, explicit_scope: true, sub_budget_ids: [],
          groups: [], monomials: [], overhead_profit_index: budget.direct_administration ? null : '39',
        } };
        change([...stored.entries, entry]);
        select(entry.id);
      },
    });
  }

  function rename() {
    if (!current || !stored) return;
    open({ title: 'Editar fórmula', fields: [
      { name: 'code', label: 'Código', value: current.code },
      { name: 'name', label: 'Descripción', value: current.definition.name },
    ], apply({ code, name }) {
      if (stored.entries.some(e => e !== current && e.code.trim().toLowerCase() === code.toLowerCase())) {
        return 'Ya existe una fórmula con ese código.';
      }
      edit(d => { d.name = name; }, code);
    } });
  }

  function assign(ids: string[], overheadIndex = current?.definition.overhead_profit_index ?? null) {
    if (!current) return;
    const def = current.definition;
    const next = { ...def, sub_budget_ids: ids, explicit_scope: true, overhead_profit_index: overheadIndex };
    const apply = (value: FormulaDefinition) => {
      edit(d => { Object.assign(d, value); });
      setSub('');
    };
    if (!def.groups.length && !def.monomials.length) return apply(next);
    const base = { ...next, groups: [], monomials: [] };
    if (!ids.length) {
      open({ title: 'Quitar todos los subpresupuestos', danger: true, action: 'Quitar',
        description: 'Se borrarán los grupos y monomios de esta fórmula.', apply: () => apply(base) });
      return;
    }
    void perform(async () => {
      const preview = await calculateFormula(context, base).catch((error: unknown) => {
        if (mounted.current) open({ title: 'Alcance sin cálculo', danger: true, action: 'Cambiar y borrar estructura',
          description: `${describeError(error)} Para guardar el nuevo alcance como borrador se quitarán los grupos y monomios. Cancela para conservarlos.`,
          apply: () => apply(base) });
      });
      if (!preview) return;
      const { raw } = preview;
      if (!mounted.current) return;
      const adjusted = adaptStructure(def, raw.map(row => row.index));
      const removed = [...def.groups.flatMap(g => [g.representative, ...g.members]),
        ...def.monomials.flatMap(m => m.indices)].filter(id => !raw.some(row => row.index === id.trim()));
      const update = () => apply({ ...next, ...adjusted });
      if (removed.length) open({ title: 'Actualizar estructura',
        description: `Se retirarán los IU sin incidencia (${[...new Set(removed)].join(', ')}) y los monomios vacíos. Los IU nuevos quedarán sin símbolo.`,
        apply: update });
      else update();
      return undefined;
    });
  }

  function remove() {
    if (!current || !stored) return;
    if (sub) return assign(scopeIds(current, budget).filter(id => id !== sub));
    open({
      title: 'Quitar fórmula', description: current.definition.name, danger: true, action: 'Quitar',
      apply: () => { change(stored.entries.filter(entry => entry !== current)); select(''); },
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
    } finally { setWorking(false); }
  }

  return (
    <section className="panel workspace-view formula-page">
      <header className="panel-title"><h2>Fórmula polinómica</h2><span>{budget.name}</span></header>
      <div className="planning-workspace">
        <aside className="planning-tools" aria-label="Herramientas de fórmulas">
          <button disabled={disabled} onClick={create}>Nueva fórmula</button>
          <button disabled={disabled || !current} onClick={rename}>Editar fórmula</button>
          <button disabled={disabled || !current} onClick={() => setPicker(true)}>Insertar SubPpto</button>
          <button disabled={disabled || !current} onClick={remove}>{sub ? 'Quitar ítem' : 'Quitar fórmula'}</button>
          <button disabled={disabled || blocked || !current} onClick={() => { setNotice(undefined); setRefresh(refresh + 1); }}>Calcular fórmula</button>
          <button className="primary" disabled={disabled || !modified} onClick={() => stored && void perform(async () => {
            setStored(await saveFormulaDefinitions(context, stored.version, stored.entries));
            setModified(false);
            if (mounted.current) onDirty(false);
            return 'Fórmulas guardadas.';
          })}>Guardar fórmulas</button>
          <nav aria-label="Informes">
            <button disabled={disabled || !result} onClick={() => setPrint('fórmula')}>Imprimir fórmula</button>
            <button disabled={disabled || !result} onClick={() => setPrint('agrupamiento')}>Imprimir agrupamiento</button>
            <button disabled={disabled || !result} onClick={() => current && void perform(async () =>
              await exportFormula(context, current, names) ? 'Libro exportado.' : undefined)}>Exportar a Excel</button>
          </nav>
          {recalculationPending && <span role="status">Usa F5 para recalcular los importes.</span>}
          {unassigned && <span role="status">Usa Insertar SubPpto para asignar subpresupuestos a esta fórmula.</span>}
          {current && !budget.direct_administration && (budget.footer.scope === 'summary_only' && current.definition.sub_budget_ids.length
            ? <span role="status">Pie solo en hoja resumen. Los subpresupuestos aportan únicamente el costo directo.</span>
            : !overhead && <span role="status">Sin IU asignado para gastos generales y utilidad.</span>)}
          {dirty && <span role="status">Guarda el presupuesto para trabajar con sus fórmulas.</span>}
          {(working || (!dirty && !notice && !stored)) && <span role="status">Procesando…</span>}
          {modified && !working && <span role="status">Cambios de fórmula sin guardar</span>}
          {!dirty && !stored && notice?.error && <button onClick={() => setRetry(retry + 1)}>Reintentar</button>}
          {notice && <span role={notice.error ? 'alert' : 'status'} className={notice.error ? 'error-text' : undefined}>{notice.text}</span>}
          {valid?.error && <span role="alert" className="error-text">{valid.error}</span>}
          {result?.monomials.some(m => !m.symbol) && <span role="status">Fórmula incompleta. K omite los monomios sin símbolo.</span>}
        </aside>
        <div className="formula-editor">
          <section className="panel formula-block" aria-labelledby="formula-definitions">
            <header className="panel-title"><h3 id="formula-definitions">1. Fórmulas polinómicas</h3>
              {current && <label className="fp-overhead">IU de gastos generales y utilidad
                <select value={overhead} disabled={disabled || blocked} onChange={e => assign(scopeIds(current, budget), e.target.value || null)}>
                  <option value="">Sin incluir</option>
                  {options.map(id => <option key={id} value={id}>{id} · {Object.hasOwn(names, id) ? names[id] : 'Sin descripción'}</option>)}
                </select></label>}
            </header>
            <div className="formula-block-body">
              {stored && !current && <p className="empty compact">Usa Nueva fórmula para empezar.</p>}
              <FormulaTree entries={stored?.entries ?? []} active={current} budget={budget} disabled={disabled} sub={sub} select={select} />
            </div>
          </section>
          <FormulaEditor key={current?.id} definition={current?.definition} names={names} currency={budget.currency}
            edit={edit} open={open} disabled={disabled || blocked} result={result} />
        </div>
      </div>
      {picker && current && <ScopePicker budget={budget} resources={resources} entry={current}
        close={ids => { setPicker(false); if (ids) assign(ids); }} />}
      {print && current && result && <FormulaPrint kind={print} entry={current} result={result}
        budget={budget} project={project} names={names} close={() => setPrint(undefined)} />}
    </section>
  );
}
