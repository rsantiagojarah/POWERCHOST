import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, exportBudget, loadWorkspace, previewBudget, registerCatalogAnalysis, registerCatalogAnalysisGraph, replaceResource, saveWorkspace,
  updateTitleCatalog, type BudgetLetterhead } from './bridge';
import type { Analysis, Budget, BudgetPreview, Id, Mutate, Project, Resource } from './model';
import { markSaved, mergeCatalog, publish, record, startHistory, step, type Direction, type History, type WorkLocation } from './workspace-history';
import { applyResourceImport, type ImportCandidate } from './resource-import';
import { importProject, exportProject } from './project-exchange';
import { emptyTitles, mergeTitleCatalog, type TitleCatalogAction } from './title-catalog';

type Notice = { text: string; kind: 'error' | 'success' };

export interface RecalculationSnapshot {
  budget: Budget;
  resources: Resource[];
  preview?: BudgetPreview;
}

export function useWorkspace(location: WorkLocation, navigate: (target: WorkLocation) => void) {
  const [history, setHistory] = useState<History>();
  const stored = history?.stored;
  const [savedProjects, setSavedProjects] = useState<Project[]>([]);
  const dirty = stored?.data !== history?.saved;
  const [busy, setBusy] = useState('');
  const busyRef = useRef(false);
  const [notice, setNotice] = useState<Notice>();
  const recalculations = history?.pending ?? new Map<Id, RecalculationSnapshot>();

  function travel(direction: Direction) {
    const target = history?.[direction].at(-1);
    if (!history || !target || busyRef.current) return;
    setHistory(step(history, direction, location));
    setNotice(undefined);
    navigate(target.location);
  }

  const run = useCallback(async (label: string, operation: () => Promise<string | undefined>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(label);
    setNotice(undefined);
    try {
      const message = await operation();
      if (message) setNotice({ text: message, kind: 'success' });
    } catch (error) {
      setNotice({ text: describeError(error), kind: 'error' });
    } finally {
      setBusy('');
      busyRef.current = false;
    }
  }, []);

  const reload = useCallback(() => {
    void run('Abriendo datos…', async () => {
      const saved = await loadWorkspace();
      setSavedProjects(saved.data.projects);
      setHistory(startHistory(saved));
      return undefined;
    });
  }, [run]);

  useEffect(reload, [reload]);

  const mutate: Mutate = (edit) => {
    if (!stored || busyRef.current) return;
    setHistory((previous) => {
      if (!previous) return previous;
      const data = structuredClone(previous.stored.data);
      edit(data);
      return record(previous, location, data);
    });
    setNotice(undefined);
  };

  function save() {
    if (!stored || !dirty) return;
    void run('Guardando…', async () => {
      const saved = await saveWorkspace(stored.revision, stored.data);
      setSavedProjects(saved.data.projects);
      setHistory(current => current && markSaved(current, saved));
      return 'Cambios guardados en SQLite.';
    });
  }

  async function registerAnalysis(project: Project, budget: Budget, analysis: Analysis, descendants: Analysis[] = []): Promise<Analysis> {
    if (!stored || busyRef.current) throw new Error('Espera a que termine la operación actual.');
    const resourceIds = new Set(stored.data.resources.map(r => r.id));
    if ([analysis, ...descendants].some(a => a.components.some(c => !c.sub_analysis_id && !resourceIds.has(c.resource_id)))) {
      throw new Error('Hay insumos que ya no están disponibles. Revisa el análisis antes de registrarlo.');
    }
    busyRef.current = true;
    setNotice(undefined);
    try {
      const scope: Project = { ...project, budgets: [{
        ...budget, analyses: [], prices: [],
        sub_budgets: budget.sub_budgets.map((sub) => ({ ...sub, nodes: [] })),
      }] };
      const catalogs = project.group_number == null ? stored.data.catalogs : undefined;
      const saved = descendants.length ? await registerCatalogAnalysisGraph(stored.revision, scope, budget.id, [analysis, ...descendants], catalogs) :
        await registerCatalogAnalysis(stored.revision, scope, budget.id, analysis, catalogs);
      const savedProject = saved.data.projects.find((item) => item.id === project.id);
      const entries = savedProject?.budgets.find((item) => item.id === budget.id)?.analyses ?? [];
      const registered = entries.find((item) => item.id === analysis.id) ??
        (analysis.origin && entries.find(({ origin }) => origin?.project_id === analysis.origin?.project_id &&
          origin?.analysis_id === analysis.origin?.analysis_id));
      if (!registered || !savedProject) throw new Error('No se encontró el análisis registrado.');
      setSavedProjects(saved.data.projects);
      setHistory(current => current && mergeCatalog(current, saved.revision, data => {
        const target = data.projects.find((item) => item.id === project.id);
        const targetBudget = target?.budgets.find((item) => item.id === budget.id);
        if (!target || !targetBudget || targetBudget.status !== 'draft') return;
        const selectedIds = new Set([registered.id, ...descendants.map(a => a.id)]);
        const existingIds = new Set(targetBudget.analyses.map(a => a.id));
        const additions = entries.filter(a => selectedIds.has(a.id) && !existingIds.has(a.id));
        if (!additions.length) return data;
        const availableResources = new Set(data.resources.map(r => r.id));
        if (additions.some(a => a.components.some(c => !c.sub_analysis_id && !availableResources.has(c.resource_id)))) return;
        const available = new Set([...targetBudget.analyses, ...additions].map(a => a.id));
        if (additions.some(a => a.components.some(c => c.sub_analysis_id && !available.has(c.sub_analysis_id)))) return;
        const updated = { ...targetBudget, analyses: [...targetBudget.analyses, ...additions] };
        const work = { ...target, group_number: savedProject.group_number,
          budgets: target.budgets.map(b => b === targetBudget ? updated : b) };
        return { ...data, projects: data.projects.map(p => p === target ? work : p) };
      }));
      return registered;
    } finally {
      busyRef.current = false;
    }
  }

  async function updateTitles(action: TitleCatalogAction) {
    if (!stored || busyRef.current) throw new Error('Espera a que termine la operación actual.');
    busyRef.current = true;
    try {
      const receipt = await updateTitleCatalog(stored.revision, action);
      setHistory(current => current && mergeCatalog(current, receipt.revision,
        data => mergeTitleCatalog({ ...current.stored, data }, receipt).data));
      return receipt;
    } finally { busyRef.current = false; }
  }

  async function replaceBudgetResource(projectId: Id, budgetId: Id, sourceId: Id, destinationId: Id,
    factor: string, preview?: BudgetPreview) {
    if (!stored || busyRef.current) throw new Error('Espera a que termine la operación actual.');
    const budget = stored.data.projects.find(({ id }) => id === projectId)?.budgets.find(({ id }) => id === budgetId);
    if (budget?.status !== 'draft') throw new Error('Selecciona una revisión en borrador.');
    const { resources } = stored.data;
    busyRef.current = true;
    setBusy('Reemplazando insumo…');
    try {
      const analyses = await replaceResource(budget, resources, sourceId, destinationId, factor);
      setHistory((previous) => {
        if (!previous) return previous;
        const data = structuredClone(previous.stored.data);
        const target = data.projects.find(({ id }) => id === projectId)?.budgets.find(({ id }) => id === budgetId);
        if (!target) return previous;
        target.analyses = analyses;
        const pending = previous.pending.has(budgetId) ? previous.pending :
          new Map(previous.pending).set(budgetId, { budget, resources, preview });
        return record(previous, location, data, pending);
      });
      setNotice(undefined);
    } finally {
      busyRef.current = false;
      setBusy('');
    }
  }

  function importBudgetResources(projectId: Id, budgetId: Id, rows: ImportCandidate[]) {
    if (!stored || busyRef.current) throw new Error('Espera a que termine la operación actual.');
    const data = structuredClone(stored.data);
    const budget = data.projects.find(({ id }) => id === projectId)?.budgets.find(({ id }) => id === budgetId);
    if (budget?.status !== 'draft') throw new Error('Selecciona una revisión en borrador.');
    applyResourceImport(budget, data.resources, rows);
    setHistory(current => current && record(current, location, data));
    setNotice({ text: 'Importación aplicada. Guarda el presupuesto para conservar los cambios.', kind: 'success' });
  }

  function clearRecalculation(budgetId: Id) {
    setHistory(current => current && publish(current, budgetId));
  }

  function exportExcel(budget: Budget, letterhead?: BudgetLetterhead) {
    if (!stored) return;
    void run('Exportando…', async () =>
      (await exportBudget(budget, stored.data.resources, letterhead)) ? 'Libro de Excel exportado.' : undefined,
    );
  }

  function importFile(folder: Id, select: (id: Id) => void) {
    if (!stored || dirty) return;
    void run('Importando obra…', async () => {
      const result = await importProject(stored.revision, folder);
      if (!result) return undefined;
      setSavedProjects(result.stored.data.projects);
      setHistory({ ...startHistory(result.stored), pending: recalculations });
      select(result.project_id);
      return 'Obra importada y guardada en la base actual.';
    });
  }

  function exportFile(project: Project) {
    if (!stored || dirty) return;
    void run('Exportando obra…', async () =>
      await exportProject(stored.revision, project) ? 'Obra exportada en formato PowerChost.' : undefined);
  }

  return { stored, savedProjects, dirty, busy, notice, mutate, save, reload, registerAnalysis, exportExcel,
    travel, canUndo: Boolean(history?.past.length), canRedo: Boolean(history?.future.length),
    recalculations, replaceBudgetResource, importBudgetResources, clearRecalculation, importFile, exportFile,
    titleCatalog: { entries: stored?.data.catalogs?.titles?.entries ?? emptyTitles, update: updateTitles } };
}

interface Calculation {
  budget: Budget;
  resources: Resource[];
  generation: number;
  preview?: BudgetPreview;
  error?: string;
}

export function useCalculation(budget?: Budget, resources?: Resource[]) {
  const [result, setResult] = useState<Calculation>();
  const [generation, setGeneration] = useState(0);
  const recalculate = useCallback(() => setGeneration((value) => value + 1), []);

  useEffect(() => {
    if (!budget || !resources) return;
    let current = true;
    const timeout = window.setTimeout(() => {
      void previewBudget(budget, resources).then(
        (preview) => { if (current) setResult({ budget, resources, generation, preview }); },
        (error: unknown) => { if (current) setResult({ budget, resources, generation, error: describeError(error) }); },
      );
    }, 80);
    return () => {
      window.clearTimeout(timeout);
      current = false;
    };
  }, [budget, resources, generation]);

  const isCurrent = result?.budget === budget && result?.resources === resources && result?.generation === generation;
  return { calculation: isCurrent ? result : undefined, recalculate };
}
