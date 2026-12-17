import { useState } from 'react';
import { analysisCode, analysisGroup, type AnalysisCatalog, type AnalysisData } from './analysis-catalog';
import { AnalysisPicker, type AnalysisSelection } from './analysis-picker';
import type { AnalysisPickerFilters } from './analysis-picker-filters';
import { ApuComponentTable, ApuCostSummary } from './apu-component-table';
import { ApuResourcePicker } from './apu-resource-picker';
import type { ApuResourceActionsContext } from './apu-resource-actions';
import type { OpenDialog } from './dialog';
import { InlineDecimal } from './inline-decimal';
import { amount, newId, type Analysis, type AnalysisTotals, type Budget, type BudgetIssue, type BudgetNode,
  type Component, type EditBudget, type Resource } from './model';
import { analysisUnitKey } from './node-actions';
import { appendUniqueResource, updateUniqueResource } from './analysis-resources';
import { setResourcePrice } from './resource-fields';
import { duplicateAnalysis } from './structure';
import { useSubanalysis } from './subanalysis-controls';
import { placeSubanalysis, subanalysisRejection } from './subanalysis';
import { PriceSearchDialog } from './price-search-dialog';
import type { RecalculationSnapshot } from './workspace';
import type { ProjectCatalogs } from './model';
import './styles/apu.css';

const modes = { quantity: 'Cantidad fija', crew: 'Cuadrilla', percent_labor: '% mano de obra' };

interface AnalysisEditorProps {
  resourceActions: ApuResourceActionsContext;
  budget: Budget;
  catalog: AnalysisCatalog;
  subId: string;
  node: BudgetNode;
  resources: Resource[];
  usageSnapshot?: RecalculationSnapshot;
  totals?: AnalysisTotals;
  analysisTotals?: AnalysisTotals[];
  issues?: BudgetIssue[];
  filters: AnalysisPickerFilters;
  edit: EditBudget;
  open: OpenDialog;
  onEditData: (id: string, data: AnalysisData) => void;
}

export function AnalysisEditor({ budget, catalog, subId, node, resources, usageSnapshot, totals, analysisTotals, issues, filters,
  edit, open, onEditData, resourceActions }: AnalysisEditorProps) {
  const [pickerAnalysisId, setPickerAnalysisId] = useState<string>();
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);
  const [subPickerOpen, setSubPickerOpen] = useState(false);
  const [priceSearchOpen, setPriceSearchOpen] = useState(false);
  const [componentSelection, setComponentSelection] = useState<{ budget: string; analysis: string; component: string }>();
  const nested = useSubanalysis(budget, node.analysis_id);
  const analysis = nested.analysis;
  const currentTotals = nested.path.length > 1 ? analysisTotals?.find(item => item.id === analysis?.id) : totals;
  const selectedComponent = componentSelection?.budget === budget.id && componentSelection.analysis === analysis?.id ?
    analysis?.components.find((component) => component.id === componentSelection.component) : undefined;
  const selectedName = selectedComponent && (budget.analyses.find(a => a.id === selectedComponent.sub_analysis_id)?.name ??
    resources.find((resource) => resource.id === selectedComponent.resource_id)?.name ?? 'Insumo no disponible');
  const selectedResource = selectedComponent?.sub_analysis_id ? undefined :
    resources.find((resource) => resource.id === selectedComponent?.resource_id);
  const editable = budget.status === 'draft';
  const unitPending = Boolean(analysis && analysisUnitKey(analysis.unit) !== analysisUnitKey(node.unit));
  const references = analysis ? budget.sub_budgets.reduce((count, sub) =>
    count + sub.nodes.filter((entry) => entry.analysis_id === analysis.id).length, 0) : 0;
  const analysisIssues = issues?.filter((issue) => issue.analysis_id === analysis?.id && issue.kind !== 'quantity');

  function link(choice: AnalysisSelection | null) {
    edit((current) => {
      if (current.status !== 'draft') return;
      const target = current.sub_budgets.find((entry) => entry.id === subId)?.nodes.find((entry) => entry.id === node.id);
      if (target?.kind !== 'item') return;
      if (!choice) {
        target.analysis_id = null;
        return;
      }
      const existing = current.analyses.find((entry) => entry.id === choice.analysis.id);
      if (choice.isNew ? existing : !existing) return;
      const source = existing ?? choice.analysis;
      if (analysisUnitKey(source.unit) !== analysisUnitKey(target.unit)) return;
      if (choice.isNew) current.analyses.push(source);
      target.analysis_id = source.id;
    });
  }

  function editAnalysis(change: (current: Analysis) => void, resource?: Resource, catalogs?: ProjectCatalogs) {
    if (!analysis) return;
    edit((current) => {
      const target = current.analyses.find((item) => item.id === analysis.id);
      if (target) change(target);
    }, resource, catalogs);
  }

  function analysisEditor(action: 'duplicate' | 'edit') {
    if (!analysis) return;
    if (action === 'duplicate' && unitPending) return;
    open({
      title: action === 'duplicate' ? 'Duplicar análisis' : 'Editar análisis',
      description: action === 'edit' && references > 1 ? `Este análisis está vinculado a ${references} partidas.` : analysis.unit,
      fields: [
        { name: 'name', label: 'Nombre del análisis', value: action === 'duplicate' ? `${analysis.name} (copia)` : analysis.name },
        { name: 'productivity', label: 'Rendimiento por jornada', value: analysis.productivity, decimals: 6 },
      ],
      apply({ name, productivity }) {
        if (!/[1-9]/.test(productivity)) return 'El rendimiento debe ser mayor que cero.';
        if (action === 'edit') editAnalysis((target) => Object.assign(target, { name, productivity }));
        else link({ analysis: { ...duplicateAnalysis(analysis, name), productivity }, isNew: true });
      },
    });
  }

  function insertResource(resource: Resource, register?: boolean, catalogs?: ProjectCatalogs) {
    if (!analysis) return 'Selecciona un APU antes de insertar el insumo.';
    const id = newId();
    const problem = appendUniqueResource(structuredClone(analysis), resource, resources, id);
    if (problem) return problem;
    editAnalysis((target) => { appendUniqueResource(target, resource, resources, id); }, register ? resource : undefined, catalogs);
  }

  function componentEditor(current: Component) {
    if (!analysis) return;
    if (current.sub_analysis_id) {
      open({ title: 'Editar subpartida', fields: [{ name: 'factor', label: 'Cantidad', value: current.factor, decimals: 6, required: false }],
        apply: ({ factor }) => setFactor(current, factor) });
      return;
    }
    open({
      title: 'Editar aporte',
      fields: [
        { name: 'resource_id', label: 'Insumo', value: current.resource_id, options: resources.map((resource) => ({
          value: resource.id, label: `${resource.code} · ${resource.name} (${resource.unit})`,
        })) },
        { name: 'mode', label: 'Forma de aporte', value: current.mode, options: Object.entries(modes)
          .map(([value, label]) => ({ value, label })) },
        { name: 'factor', label: 'Cantidad, cuadrilla o porcentaje', value: current.factor, decimals: 6, required: false },
      ],
      apply({ resource_id, mode, factor }) {
        const values = { resource_id, mode: mode as Component['mode'], factor };
        const problem = updateUniqueResource(structuredClone(analysis), resources, current.id, values);
        if (problem) return problem;
        editAnalysis((target) => { updateUniqueResource(target, resources, current.id, values); });
      },
    });
  }

  function removeComponent(component: Component) {
    open({
      title: 'Quitar aporte', action: 'Quitar', danger: true,
      description: 'El aporte se quitará del análisis en todas las partidas que lo utilicen en esta revisión.',
      apply: () => editAnalysis((target) => {
        target.components = target.components.filter((item) => item.id !== component.id);
      }),
    });
  }

  function setFactor(component: Component, factor: string) {
    editAnalysis((target) => {
      const existing = target.components.find((item) => item.id === component.id);
      if (existing) existing.factor = factor;
    });
  }

  const closePicker = () => setPickerAnalysisId(undefined);
  return (
    <div className="detail-content apu-editor">
      <aside className="apu-actions" aria-label="Herramientas del análisis de costos">
        {nested.path.length > 1 && <button onClick={nested.back}>← Volver al APU</button>}
        <button className="primary" disabled={!editable || !analysis}
          onClick={() => analysis && setPickerAnalysisId(analysis.id)}>Insertar insumo</button>
        <button disabled={!editable || !analysis} onClick={() => setSubPickerOpen(true)}>Insertar subpartida</button>
        <button disabled={!editable || !selectedComponent}
          aria-label={selectedName ? `Editar aporte de ${selectedName}` : 'Editar aporte seleccionado'}
          title={selectedName ?? 'Selecciona un insumo en la tabla.'}
          onClick={() => selectedComponent && componentEditor(selectedComponent)}>Editar aporte</button>
        <button disabled={!editable || !selectedComponent}
          aria-label={selectedName ? `Quitar ${selectedName}` : 'Quitar insumo seleccionado'}
          title={selectedName ?? 'Selecciona un insumo en la tabla.'}
          onClick={() => selectedComponent && removeComponent(selectedComponent)}>Quitar</button>
        <button disabled={!editable || !selectedResource}
          title={selectedResource ? `Buscar precio de ${selectedResource.name}` : 'Selecciona un insumo en la tabla.'}
          onClick={() => setPriceSearchOpen(true)}>Buscar precio</button>
        <hr />
        <button disabled={!editable || nested.path.length > 1} onClick={() => setLinkPickerOpen(true)}>Vincular APU</button>
        <button disabled={!editable || !analysis || unitPending || nested.path.length > 1}
          title={unitPending ? 'Usa Recalcular todo para actualizar la unidad de la partida.' : undefined}
          onClick={() => analysisEditor('duplicate')}>Duplicar APU</button>
        <button disabled={!editable || !analysis} onClick={() => analysisEditor('edit')}>Editar APU</button>
      </aside>
      {!analysis ? <p className="empty compact">Vincula un análisis para calcular el precio unitario.</p> : (
        <>
          <div className="analysis-title apu-heading">
            <div className="apu-details">
              <span className="code apu-identity" title={analysisGroup(catalog.project)}>{analysisCode(analysis)}</span>
              <strong title={analysis.name}>{analysis.name} · {analysis.unit}</strong>
              {references > 1 && <span className="apu-shared">Compartido por {references} partidas</span>}
            </div>
            <span className="apu-metric">Rendimiento
              <InlineDecimal label="Rendimiento" value={analysis.productivity} positive editOnClick format={(value) => amount(value, 4)}
                onCommit={editable ? (value) => editAnalysis((target) => { target.productivity = value; }) : undefined} />
            </span>
            <span className="apu-metric">Jornada <strong className="numeric">{amount(budget.workday_hours, 0)} h</strong></span>
          </div>
          <div className="apu-work-area">
            <ApuComponentTable analysis={analysis} budget={budget} resources={resources} totals={currentTotals} issues={analysisIssues} analysisTotals={analysisTotals} allIssues={issues}
              onOpenSubanalysis={nested.enter}
              onFactor={editable ? setFactor : undefined}
              selection={{ componentId: selectedComponent?.id, onChange: (component) =>
                setComponentSelection({ budget: budget.id, analysis: analysis.id, component: component.id }) }}
              onPrice={editable ? (resource, value) => edit((current) => setResourcePrice(current, resource.id, value)) : undefined} />
            <ApuCostSummary analysis={analysis} currency={budget.currency} resources={resources} totals={currentTotals} issues={analysisIssues} />
          </div>
          {editable && pickerAnalysisId === analysis.id && (
            <ApuResourcePicker budget={budget} subId={subId} resources={resources} analysis={analysis} usageSnapshot={usageSnapshot}
              actions={resourceActions}
              open={open} insert={insertResource} close={closePicker}>
              <div className="apu-work-area">
                <ApuComponentTable analysis={analysis} budget={budget} resources={resources} totals={currentTotals} issues={analysisIssues} scrollToLatest />
                <ApuCostSummary analysis={analysis} currency={budget.currency} resources={resources} totals={currentTotals} issues={analysisIssues} />
              </div>
            </ApuResourcePicker>
          )}
        </>
      )}
      {editable && priceSearchOpen && selectedResource && (
        <PriceSearchDialog resource={selectedResource} resources={resources} budget={budget}
          projects={resourceActions.data.projects} catalogs={resourceActions.data.catalogs}
          onClose={() => setPriceSearchOpen(false)}
          onAccept={(value) => { edit(current => setResourcePrice(current, selectedResource.id, value)); setPriceSearchOpen(false); }} />
      )}
      {editable && subPickerOpen && analysis && (
        <AnalysisPicker budget={budget} catalog={catalog} resources={resources} totals={analysisTotals} issues={issues}
          filters={filters} mode="subanalysis" canInsertBefore={Boolean(selectedComponent)} open={open} onEditData={onEditData}
          acceptError={(candidate) => subanalysisRejection(budget.analyses, analysis.id, candidate.id)}
          onAddDraft={(draft) => edit(current => { current.analyses.push(draft); })}
          onClose={() => setSubPickerOpen(false)} onAccept={(choice, options) => {
            const beforeId = options?.before ? selectedComponent?.id : undefined;
            if (choice) edit(current => { placeSubanalysis(current, analysis.id, choice.analysis, choice.isNew, beforeId); });
            if (!options?.keepOpen) setSubPickerOpen(false);
          }} />
      )}
      {editable && linkPickerOpen && (
        <AnalysisPicker budget={budget} catalog={catalog} resources={resources} totals={analysisTotals} issues={issues} filters={filters}
          mode="link" unit={node.unit} selectedId={node.analysis_id} open={open} onEditData={onEditData}
          onAddDraft={(analysis) => edit(current => { current.analyses.push(analysis); })}
          onClose={() => setLinkPickerOpen(false)} onAccept={(choice) => {
            link(choice);
            setLinkPickerOpen(false);
          }} />
      )}
    </div>
  );
}
