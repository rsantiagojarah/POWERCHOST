import type { CSSProperties } from 'react';
import type { Folder, Id } from './model';
import { folderEditor, type ProjectActions } from './project-actions';

function orderedFolders(folders: Folder[]) {
  const ids = new Set(folders.map(({ id }) => id));
  const children = new Map<Id | null, Folder[]>();
  const visited = new Set<Id>();
  const ordered: { folder: Folder; depth: number }[] = [];
  for (const folder of folders) {
    const parent = folder.parent_id && ids.has(folder.parent_id) ? folder.parent_id : null;
    const siblings = children.get(parent) ?? [];
    siblings.push(folder);
    children.set(parent, siblings);
  }

  function visit(root: Folder) {
    const pending = [{ folder: root, depth: 0 }];
    while (pending.length) {
      const entry = pending.pop()!;
      const { folder, depth } = entry;
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      ordered.push(entry);
      const nested = children.get(folder.id) ?? [];
      for (let index = nested.length - 1; index >= 0; index--) {
        pending.push({ folder: nested[index], depth: depth + 1 });
      }
    }
  }

  for (const root of children.get(null) ?? []) visit(root);
  // Keep folders reachable when imported parent links form a cycle.
  for (const folder of folders) if (!visited.has(folder.id)) visit(folder);
  return ordered;
}

export function ProjectFolders({ actions, folder, filter }: { actions: ProjectActions; folder: Id; filter: (id: Id) => void }) {
  return (
    <section className="panel workspace-view project-folders" aria-labelledby="project-folders-heading">
      <header className="panel-title"><h2 id="project-folders-heading">Carpetas</h2></header>
      <div className="view-tools"><button onClick={() => folderEditor(actions)}>Nueva carpeta</button></div>
      <ul className="folder-list">
        <li><button aria-pressed={!folder} onClick={() => filter('')}><span className="folder-symbol folder-root" aria-hidden="true" />Todas las carpetas</button></li>
        {orderedFolders(actions.data.folders).map(({ folder: item, depth }) => (
          <li key={item.id} aria-level={depth + 1} style={{ '--folder-depth': Math.min(depth, 5) } as CSSProperties}>
            <button aria-pressed={folder === item.id} title={item.name} onClick={() => filter(item.id)}><span className="folder-symbol" aria-hidden="true" />{item.name}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
