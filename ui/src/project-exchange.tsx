import { invoke } from './bridge';
import type { Project, StoredWorkspace } from './model';

export interface ImportedProject { stored: StoredWorkspace; project_id: string }

export const importProject = (expected_revision: number, folder_id?: string) =>
  invoke<ImportedProject | null>('select_project_archive', { expected_revision, folder_id: folder_id || null });

export async function exportProject(expected_revision: number, project: Project): Promise<boolean> {
  const dialog = window.__TAURI__?.dialog;
  if (!dialog) throw new Error('El selector de archivos no está disponible.');
  const name = project.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim().slice(0, 120) || 'Sin nombre';
  let path = await dialog.save({ defaultPath: `Obra-${name}.powerchost`,
    filters: [{ name: 'Obra PowerChost', extensions: ['powerchost'] }] });
  if (!path) return false;
  if (!/\.powerchost$/i.test(path)) path += '.powerchost';
  await invoke('export_project_archive', { expected_revision, project_id: project.id, path });
  return true;
}

export function ProjectExchangeTools({ disabled, dirty, project, importFile, exportFile }: {
  disabled: boolean; dirty: boolean; project?: Project; importFile(): void; exportFile(): void;
}) {
  const title = dirty ? 'Guarda los cambios antes de importar o exportar una obra.' : undefined;
  return <>
    <button disabled={disabled || dirty} title={title ?? 'Añadir una obra desde un archivo .powerchost'} onClick={importFile}>Importar</button>
    <button disabled={disabled || dirty || !project} title={title ?? 'Exportar la obra seleccionada en formato .powerchost'} onClick={exportFile}>Exportar</button>
  </>;
}
