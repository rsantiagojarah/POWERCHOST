import type { StoredWorkspace } from './model';

export interface TitleTemplate { id: string; code: string; name: string; }
export interface TitleCatalog { entries: TitleTemplate[]; next_code: number; }
export type TitleCatalogAction = { kind: 'create' | 'update'; id: string; name: string } | { kind: 'remove'; id: string };
export interface TitleCatalogReceipt { revision: number; catalog: TitleCatalog; selected_id?: string | null; }
export interface TitleCatalogService { entries: TitleTemplate[]; update: (action: TitleCatalogAction) => Promise<TitleCatalogReceipt>; }

export const emptyTitles: TitleTemplate[] = [];

export function mergeTitleCatalog(stored: StoredWorkspace, receipt: TitleCatalogReceipt): StoredWorkspace {
  return { ...stored, revision: receipt.revision, data: { ...stored.data,
    catalogs: { clients: [], locations: [], ...stored.data.catalogs, titles: receipt.catalog } } };
}
