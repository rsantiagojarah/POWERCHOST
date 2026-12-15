import type { Id, StoredWorkspace, Workspace } from './model';
import type { Selection } from './project-actions';
import type { WorkPage } from './work-navigation';
import type { RecalculationSnapshot } from './workspace';

export interface WorkLocation { page: WorkPage; folder: Id; selection: Selection }
type Pending = ReadonlyMap<Id, RecalculationSnapshot>;
type Entry = { data: Workspace; pending: Pending; location: WorkLocation };
export interface History {
  stored: StoredWorkspace;
  pending: Pending;
  saved?: Workspace;
  past: Entry[];
  future: Entry[];
}

export function startHistory(stored: StoredWorkspace): History {
  return { stored, pending: new Map(), saved: stored.data, past: [], future: [] };
}

// Workspace contains only plain records and arrays. Keep unchanged branches of
// the previous version so editing one cell doesn't retain 50 whole workspaces.
function share<T>(before: T, after: T): T {
  if (before === after || !before || !after || typeof before !== 'object' || typeof after !== 'object') return after;
  if (Array.isArray(after)) {
    if (!Array.isArray(before)) return after;
    let same = before.length === after.length;
    let byId: Map<string, unknown> | undefined;
    const result = after.map((item, i) => {
      let original = before[i];
      if (item?.id && item.id !== original?.id) {
        byId ??= new Map(before.map(record => [record?.id, record]));
        original = byId.get(item.id);
      }
      const shared = share(original, item);
      if (shared !== before[i]) same = false;
      return shared;
    });
    return same ? before : result as T;
  }
  const keys = Object.keys(after) as (keyof T)[];
  let same = keys.length === Object.keys(before).length;
  let result = after;
  for (const key of keys) {
    const value = share(before[key], after[key]);
    if (value !== before[key] || !Object.hasOwn(before, key)) same = false;
    if (value !== after[key]) {
      if (result === after) result = { ...after };
      result[key] = value;
    }
  }
  return same ? before : result;
}

export function record(history: History, location: WorkLocation, next: Workspace, pending = history.pending): History {
  const { stored, past } = history;
  const data = share(stored.data, next);
  if (data === stored.data) return history;
  const entry = { data: stored.data, pending: history.pending, location };
  return { ...history, stored: { ...stored, data }, pending, past: [...past.slice(-49), entry], future: [] };
}

export type Direction = 'past' | 'future';

export function step(history: History, direction: Direction, location: WorkLocation): History {
  const target = history[direction].at(-1);
  if (!target) return history;
  const reverse = direction === 'past' ? 'future' : 'past';
  const current = { data: history.stored.data, pending: history.pending, location };
  return { ...history, stored: { ...history.stored, data: target.data }, pending: target.pending,
    [direction]: history[direction].slice(0, -1), [reverse]: [...history[reverse], current] };
}

// F5 publishes the whole batch of replacements. Undoing a later cell edit
// must not revive the cost preview from before that batch.
export function publish(history: History, budgetId: Id): History {
  const snapshot = history.pending.get(budgetId);
  if (!snapshot) return history;
  function clear<T extends { pending: Pending }>(entry: T): T {
    if (entry.pending.get(budgetId) !== snapshot) return entry;
    const pending = new Map(entry.pending);
    pending.delete(budgetId);
    return { ...entry, pending };
  }
  return { ...clear(history), past: history.past.map(clear), future: history.future.map(clear) };
}

// A saved revision may own formulas or a schedule. Never step back through
// its creation or its permanent closure once SQLite has accepted it.
export function markSaved(history: History, stored: StoredWorkspace): History {
  const projects = new Map(stored.data.projects.map(p => [p.id, p]));
  const revisions = new Map(stored.data.projects.flatMap(p => p.budgets.map(b => [b.id, {
    project: p.id, status: b.status, subs: b.sub_budgets.map(s => s.id),
    codes: new Map(b.analyses.map(a => [a.id, a.code])),
  }] as const)));
  function align(entry: Entry): Entry | undefined {
    let count = 0;
    const works = entry.data.projects.map(project => {
      const saved = projects.get(project.id);
      if (!saved) return project;
      const budgets = project.budgets.map(budget => {
        const revision = revisions.get(budget.id);
        if (!revision || revision.project !== project.id) return budget;
        if (revision.status === 'closed' && budget.status !== 'closed') return budget;
        const ids = new Set(budget.sub_budgets.map(s => s.id));
        if (!revision.subs.every(id => ids.has(id))) return budget;
        count++;
        // Keep the group and analysis codes assigned by SQLite on first save.
        if (!budget.analyses.some(a => a.code == null && revision.codes.has(a.id))) return budget;
        return { ...budget, analyses: budget.analyses.map(a => a.code == null && revision.codes.has(a.id)
          ? { ...a, code: revision.codes.get(a.id) } : a) };
      });
      return { ...project, group_number: saved.group_number, budgets };
    });
    if (count !== revisions.size) return;
    return { ...entry, data: { ...entry.data, projects: works } };
  }
  function compatible(entries: Entry[]) {
    const result: Entry[] = [];
    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = align(entries[i]);
      if (!entry) break;
      result.push(entry);
    }
    return result.reverse();
  }
  return { ...history, stored, saved: stored.data, past: compatible(history.past), future: compatible(history.future) };
}

// Independent catalog writes must survive undo, even in a pending draft.
export function mergeCatalog(history: History, revision: number, merge: (data: Workspace) => Workspace | undefined): History {
  const data = merge(history.stored.data);
  if (!data) throw new Error('La revisión ya no está disponible.');
  let saved = history.stored.data === history.saved ? data : undefined;
  function update(entries: Entry[]) {
    const result: Entry[] = [];
    for (const entry of entries) {
      const merged = merge(entry.data);
      if (!merged) { result.length = 0; continue; }
      if (entry.data === history.saved) saved = merged;
      result.push({ ...entry, data: merged });
    }
    return result;
  }
  const past = update(history.past), future = update(history.future);
  return { ...history, stored: { revision, data }, saved, past, future };
}
