import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { describeError, invoke } from './bridge';
import { amount, type Budget, type Project, type Resource } from './model';
import {
  previewBudgetImport, previewExcelImport, selectImportCandidates, type ExcelImportRow,
  type ImportCandidate, type ImportIssue, type ImportMode, type ImportPreview,
} from './resource-import';
import './styles/resource-import-dialog.css';

interface ResourceImportDialogProps {
  source: 'budget' | 'excel';
  target: Budget;
  targetProject?: Project;
  projects: Project[];
  resources: Resource[];
  apply: (rows: ImportCandidate[]) => void;
  close: () => void;
}

interface ExcelImportFile {
  file_name: string;
  rows: ExcelImportRow[];
  issues: ImportIssue[];
}

const modes: { value: ImportMode; label: string }[] = [
  { value: 'missing', label: 'Solo faltantes' },
  { value: 'all', label: 'Todos' },
  { value: 'selected', label: 'Elegir insumos' },
];

const excelColumns = [
  'A · Nombre del insumo', 'B · Unidad', 'C · Precio opcional',
  'D · Tipo (1 mano de obra, 2 materiales, 3 equipo)', 'E · Índice Unificado opcional',
];

function revisionLabel(project: Project, budget: Budget) {
  if (project.budgets.filter(({ name }) => name === budget.name).length < 2) return budget.name;
  const position = project.budgets.findIndex(({ id }) => id === budget.id) + 1;
  return `${budget.name} · Revisión ${position}`;
}

export function ResourceImportDialog({ source, target, targetProject, projects, resources, apply, close }: ResourceImportDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const readingFile = useRef(false);
  const title = useId();
  const sourceLabel = useId();
  const [budgetId, setBudgetId] = useState('');
  const [file, setFile] = useState<ExcelImportFile>();
  const [mode, setMode] = useState<ImportMode>('missing');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const budgetOptions = useMemo(() => projects.map((project) => ({ project,
    budgets: project.budgets.filter((budget) => budget.id !== target.id && budget.currency === target.currency),
  })).filter(({ budgets }) => budgets.length > 0), [projects, target.id, target.currency]);
  const sourceBudget = budgetOptions.flatMap(({ budgets }) => budgets).find(({ id }) => id === budgetId);
  const excel = source === 'excel';
  const { preview, previewError } = useMemo((): { preview?: ImportPreview; previewError?: string } => {
    try {
      if (source === 'budget' && sourceBudget) return { preview: previewBudgetImport(sourceBudget, target, resources) };
      if (source === 'excel' && file) {
        const workbook = previewExcelImport(file.rows, target, resources);
        const issues = [...file.issues, ...workbook.issues].sort((left, right) => left.row - right.row);
        return { preview: { candidates: workbook.candidates, issues } };
      }
      return {};
    } catch (failure) {
      return { previewError: describeError(failure) };
    }
  }, [source, sourceBudget, file, target, resources]);
  const applicable = preview ? selectImportCandidates(preview.candidates, mode, selected) : [];
  const applying = new Set(applicable.map(({ id }) => id));
  const additions = applicable.filter(({ isNew }) => isNew).length;
  const replacements = applicable.filter(({ isNew, current }) => !isNew && current !== undefined).length;
  const completions = applicable.length - additions - replacements;
  function projectLabel(project: Project) {
    if (projects.filter(({ name }) => name === project.name).length < 2) return project.name;
    const number = project.group_number ?? projects.findIndex(({ id }) => id === project.id) + 1;
    return `${project.name} · Obra ${number}`;
  }

  const scope = targetProject ? `${projectLabel(targetProject)} · ${revisionLabel(targetProject, target)}` : target.name;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  async function chooseFile() {
    if (readingFile.current) return;
    readingFile.current = true;
    setLoading(true);
    setError('');
    try {
      const workbook = await invoke<ExcelImportFile | null>('select_resource_import');
      if (workbook) {
        setFile(workbook);
        setSelected(new Set());
      }
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      readingFile.current = false;
      setLoading(false);
    }
  }

  function toggle(id: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readingFile.current || target.status !== 'draft' || applicable.length === 0) return;
    try {
      apply(applicable);
      close();
    } catch (failure) {
      setError(describeError(failure));
    }
  }

  return (
    <dialog ref={dialog} className="modal resource-import" aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!readingFile.current) close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      <form onSubmit={submit}>
        <header className="panel-title"><h2 id={title}>{excel
          ? 'Importar insumos y precios desde Excel' : 'Importar precios desde otro presupuesto'}</h2></header>
        <div className="dialog-body">
          <p><strong>Presupuesto de destino</strong> · {scope}</p>
          {excel ? <div className="resource-import-source">
            <p>Usa la primera hoja. Los datos empiezan en la fila 2.</p>
            <ul className="resource-import-format">{excelColumns.map((column) => <li key={column}>{column}</li>)}</ul>
            <div className="resource-import-file">
              <button type="button" autoFocus disabled={loading} onClick={() => void chooseFile()}>
                {loading ? 'Leyendo archivo…' : 'Seleccionar archivo Excel'}
              </button>
              {file && <span>{file.file_name}</span>}
            </div>
          </div> : <div className="resource-import-source">
            <div className="form-control">
              <label htmlFor={sourceLabel}>Presupuesto de origen</label>
              <select id={sourceLabel} autoFocus value={budgetId} disabled={budgetOptions.length === 0} onChange={(event) => {
                setBudgetId(event.target.value);
                setSelected(new Set());
                setError('');
              }}>
                <option value="">Elige otro presupuesto</option>
                {budgetOptions.map(({ project, budgets }) => <optgroup key={project.id} label={projectLabel(project)}>
                  {budgets.map((budget) => <option key={budget.id} value={budget.id}>{revisionLabel(project, budget)}</option>)}
                </optgroup>)}
              </select>
            </div>
            {budgetOptions.length === 0 && <p>No hay otro presupuesto en {target.currency}.</p>}
          </div>}
          {preview && <>
            {preview.candidates.length > 0 ? <>
              <fieldset className="resource-import-modes" disabled={loading}>
                <legend>Precios que se aplicarán</legend>
                {modes.map(({ value, label }) => <label key={value}>
                  <input type="radio" name="import-mode" value={value} checked={mode === value}
                    onChange={() => { setMode(value); setError(''); }} />{label}
                </label>)}
              </fieldset>
              <div className="table-scroll resource-import-rows" tabIndex={0} aria-label="Vista previa de importación">
                <table aria-label="Insumos y precios a importar">
                  <thead><tr>{mode === 'selected' && <th scope="col">Importar</th>}
                    {excel && <th scope="col">Fila</th>}
                    <th scope="col">Código</th><th scope="col">Insumo</th><th scope="col">Unidad</th>
                    <th scope="col" className="numeric">Precio actual{target.direct_administration && ' sin IGV'} ({target.currency})</th>
                    <th scope="col" className="numeric">Precio entrante{target.direct_administration && ' sin IGV'} ({target.currency})</th>
                  </tr></thead>
                  <tbody>{preview.candidates.map(({ id, resource, current, incoming, isNew, row }) => (
                    <tr key={id} className={applying.has(id) ? 'selected' : undefined}>
                      {mode === 'selected' && <td><input type="checkbox" checked={selected.has(id)} disabled={loading}
                        aria-label={`Importar ${resource.name}${row === undefined ? ` (${resource.code})` : ` (fila ${row})`}`}
                        onChange={(event) => toggle(id, event.target.checked)} /></td>}
                      {excel && <td className="code">{row}</td>}
                      <td className="code">{resource.code}</td><td>{resource.name}</td><td>{resource.unit}</td>
                      <td className="numeric">{isNew ? 'Nuevo' : current === undefined ? 'Pendiente' : amount(current)}</td>
                      <td className="numeric">{incoming === undefined ? 'Sin precio' : amount(incoming)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <p role="status" className="resource-import-summary">Insumos nuevos {additions} · Precios por completar {completions} · Precios por reemplazar {replacements}</p>
            </> : <p>No hay insumos ni precios para importar.</p>}
            {preview.issues.length > 0 && <details className="resource-import-issues">
              <summary>Filas con errores ({preview.issues.length})</summary>
              <ul>{preview.issues.map(({ row, message }, index) => <li key={`${row}-${index}`}>Fila {row} · {message}</li>)}</ul>
            </details>}
          </>}
          {(error || previewError) && <p role="alert" className="error-text">{error || previewError}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" disabled={loading} onClick={close}>Cancelar</button>
          <button type="submit" className="primary" disabled={loading || target.status !== 'draft' || applicable.length === 0}>
            Aplicar importación
          </button>
        </footer>
      </form>
    </dialog>
  );
}
