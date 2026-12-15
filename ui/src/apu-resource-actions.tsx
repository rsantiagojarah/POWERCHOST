import { useId, useState } from 'react';
import type { OpenDialog } from './dialog';
import type { Budget, Id, Mutate, Project, Resource, Workspace } from './model';
import { readResource, resourceFields } from './resource-fields';
import type { ImportCandidate } from './resource-import';
import { ResourceImportDialog } from './resource-import-dialog';
import { duplicateResource, resourceMutationBlock, removeUnreferencedResource } from './resource-picker-actions';
import { prepareUnifiedIndexCatalogs } from './unified-indices';
import { ResourceReplacementDialog } from './resource-replacement-dialog';

export interface ApuResourceActionsContext {
  data: Workspace;
  project: Project;
  mutate: Mutate;
  onImportResources: (rows: ImportCandidate[]) => void;
  onReplaceResource: (sourceId: Id, destinationId: Id, factor: string) => Promise<void>;
}

interface Props {
  context: ApuResourceActionsContext;
  budget: Budget;
  resources: Resource[];
  selected?: Resource;
  open: OpenDialog;
  createResource: () => void;
  select: (id?: string) => void;
  selectedHidden: boolean;
}

export function ApuResourceActions({ context, budget, resources, selected, open, createResource, select, selectedHidden }: Props) {
  const importOptionsId = useId();
  const [showImportOptions, setShowImportOptions] = useState(false);
  const [importSource, setImportSource] = useState<'budget' | 'excel'>();
  const [replacementSourceId, setReplacementSourceId] = useState<string>();
  const replacementSource = resources.find(({ id }) => id === replacementSourceId);
  const usedInRevision = Boolean(selected && budget.analyses.some(({ components }) =>
    components.some(({ resource_id }) => resource_id === selected.id)));
  const editBlock = selected ? resourceMutationBlock(context.data, selected.id, 'edit') : 'Selecciona un insumo.';
  const deleteBlock = selected ? resourceMutationBlock(context.data, selected.id, 'delete') : 'Selecciona un insumo.';
  const replaceBlock = !selected ? 'Selecciona un insumo.' : !usedInRevision ?
    'El insumo no se usa en esta revisión.' : undefined;

  function duplicate() {
    if (!selected) return;
    const original = selected;
    const fields = resourceFields(resources, undefined, context.data.catalogs).map((field) => ({
      ...field,
      required: field.name === 'unified_index' && !original.unified_index ? false : field.required,
      value: field.name === 'identifier' ? '' : field.name === 'unified_index' ? original.unified_index :
        field.name === 'name' ? original.name : field.name === 'unit' ? original.unit :
          field.name === 'kind' ? original.kind : field.value,
    }));
    open({
      title: 'Duplicar insumo', action: 'Duplicar', fields,
      apply(values, selectedCatalogs) {
        const catalogs = prepareUnifiedIndexCatalogs(selectedCatalogs ?? context.data.catalogs);
        const resource = duplicateResource(original, values, resources, catalogs);
        if (typeof resource === 'string') return resource;
        context.mutate((workspace) => { workspace.resources.push(resource); workspace.catalogs = catalogs; });
        select(resource.id);
      },
    });
  }

  function editResource() {
    if (!selected || editBlock) return;
    const original = selected;
    open({
      title: 'Editar insumo', fields: resourceFields(resources, original, context.data.catalogs),
      apply(values, selectedCatalogs) {
        const block = resourceMutationBlock(context.data, original.id, 'edit');
        if (block) return block;
        const catalogs = prepareUnifiedIndexCatalogs(selectedCatalogs ?? context.data.catalogs);
        const resource = readResource(values, resources, original, catalogs);
        if (typeof resource === 'string') return resource;
        context.mutate((workspace) => {
          if (resourceMutationBlock(workspace, original.id, 'edit')) return;
          const entry = workspace.resources.find(({ id }) => id === original.id);
          if (entry) Object.assign(entry, resource);
          workspace.catalogs = catalogs;
        });
      },
    });
  }

  function deleteResource() {
    if (!selected || deleteBlock) return;
    const original = selected;
    open({
      title: 'Eliminar insumo', action: 'Eliminar', danger: true,
      description: `Se eliminará ${original.code} · ${original.name} del catálogo general.`,
      apply() {
        const block = resourceMutationBlock(context.data, original.id, 'delete');
        if (block) return block;
        context.mutate((workspace) => { removeUnreferencedResource(workspace, original.id); });
        select(undefined);
      },
    });
  }

  return <>
    <aside className="apu-picker-actions" aria-label="Acciones de insumos">
      <button type="button" aria-expanded={showImportOptions} aria-controls={importOptionsId}
        onClick={() => setShowImportOptions((value) => !value)}>Importar precios</button>
      <div id={importOptionsId} hidden={!showImportOptions} className="apu-picker-import-options"
        role="group" aria-label="Origen de la importación">
        <button type="button" onClick={() => { setShowImportOptions(false); setImportSource('budget'); }}>Desde otro presupuesto</button>
        <button type="button" onClick={() => { setShowImportOptions(false); setImportSource('excel'); }}>Desde Excel</button>
      </div>
      <button type="button" aria-label="Nuevo insumo" aria-keyshortcuts="Control+N" title="Ctrl+N"
        onClick={createResource}>Nuevo</button>
      <button type="button" disabled={!selected} title={selected ? undefined : 'Selecciona un insumo.'}
        onClick={duplicate}>Duplicar</button>
      <button type="button" disabled={Boolean(editBlock)} title={editBlock} onClick={editResource}>Editar insumo</button>
      <button type="button" disabled={Boolean(deleteBlock)} title={deleteBlock} onClick={deleteResource}>Eliminar insumo</button>
      <button type="button" disabled={Boolean(replaceBlock)} title={replaceBlock}
        onClick={() => setReplacementSourceId(selected?.id)}>Reemplazar</button>
      <div className="apu-picker-action-hints" role="status">
        {!selected && <p>Selecciona un insumo para usar las acciones.</p>}
        {selectedHidden && selected && <p>{selected.name} sigue visible por estar seleccionado, aunque no coincida con los filtros.</p>}
        {selected && editBlock && <p>Editar: {editBlock}</p>}
        {selected && deleteBlock && <p>Eliminar: {deleteBlock}</p>}
        {selected && replaceBlock && <p>Reemplazar: {replaceBlock}</p>}
      </div>
    </aside>
    {importSource && <ResourceImportDialog source={importSource} target={budget} targetProject={context.project}
      projects={context.data.projects} resources={resources} apply={context.onImportResources}
      close={() => setImportSource(undefined)} />}
    {replacementSource && <ResourceReplacementDialog source={replacementSource} resources={resources}
      budget={budget} project={context.project} apply={context.onReplaceResource}
      close={() => setReplacementSourceId(undefined)} />}
  </>;
}
