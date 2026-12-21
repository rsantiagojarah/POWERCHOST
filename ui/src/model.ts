import type { TitleCatalog } from './title-catalog';
import type { Footer, FooterLineTotals } from './footer-model';

export type { Footer, FooterLine, FooterLineTotals, FooterScope } from './footer-model';

export type Id = string;
export type Decimal = string;

export interface Folder {
  id: Id;
  name: string;
  parent_id?: Id | null;
}

export interface Workspace {
  folders: Folder[];
  projects: Project[];
  resources: Resource[];
  catalogs?: ProjectCatalogs;
}

export interface Client { id: Id; code: string; name: string; }
export interface ProjectLocation { id: Id; code: string; district: string; province: string; department: string; }
export interface ProjectCurrency { code: string; symbol: string; name: string; }
export interface UnifiedIndex { code: string; name: string; source: 'inei-2026' | 'custom'; }
export interface ProjectCatalogs {
  clients: Client[]; locations: ProjectLocation[]; locations_seeded?: boolean; currencies?: ProjectCurrency[];
  titles?: TitleCatalog; unified_indices?: UnifiedIndex[];
}

export interface ProjectSettings {
  client_id?: Id | null;
  location_id?: Id | null;
  locality: string;
  cost_date?: string | null;
  default_currency: string;
  default_workday_hours: Decimal;
  analysis_group: string;
  letterhead_left: string;
  letterhead_right: string;
  direct_administration: boolean;
  consecutive_items: boolean;
}

export interface StoredWorkspace {
  revision: number;
  data: Workspace;
}

export interface Project {
  id: Id;
  name: string;
  client: string;
  location: string;
  folder_id?: Id | null;
  group_number?: number | null;
  settings?: ProjectSettings | null;
  budgets: Budget[];
}

export interface Budget {
  id: Id;
  name: string;
  currency: string;
  status: 'draft' | 'closed';
  workday_hours: Decimal;
  direct_administration?: boolean;
  consecutive_items?: boolean;
  sub_budgets: SubBudget[];
  prices: Price[];
  analyses: Analysis[];
  footer: Footer;
}

export interface SubBudget {
  id: Id;
  name: string;
  nodes: BudgetNode[];
}

export interface BudgetNode {
  id: Id;
  parent_id?: Id | null;
  kind: 'title' | 'item';
  code: string;
  name: string;
  unit: string;
  quantity: Decimal;
  analysis_id?: Id | null;
  measurements: Measurement[];
}

export interface Measurement {
  id: Id;
  name: string;
  kind: 'normal' | 'steel';
  count: Decimal;
  length: Decimal;
  width?: Decimal | null;
  height?: Decimal | null;
  weight_per_meter?: Decimal | null;
}

export interface Resource {
  id: Id;
  code: string;
  name: string;
  unit: string;
  kind: 'labor' | 'material' | 'equipment';
  unified_index?: string | null;
}

export const resourceKinds = { labor: 'Mano de obra', material: 'Material', equipment: 'Equipo' };

export interface Price {
  resource_id: Id;
  amount: Decimal;
}

export interface Analysis {
  id: Id;
  name: string;
  unit: string;
  productivity: Decimal;
  components: Component[];
  code?: number | null;
  own_code?: string;
  origin?: AnalysisOrigin | null;
}

export interface AnalysisOrigin {
  project_id: Id;
  analysis_id: Id;
}

export interface Component {
  id: Id;
  resource_id: Id;
  sub_analysis_id?: Id | null;
  mode: 'quantity' | 'crew' | 'percent_labor';
  factor: Decimal;
}

export interface BudgetTotals {
  nodes: NodeTotals[];
  analyses: AnalysisTotals[];
  direct_cost: Decimal;
  overhead: Decimal;
  profit: Decimal;
  subtotal: Decimal;
  tax: Decimal;
  total: Decimal;
  footer_lines?: FooterLineTotals[];
  footer_error?: string | null;
}

export interface BudgetIssue {
  analysis_id: Id;
  component_id?: Id | null;
  node_id?: Id;
  kind: 'factor' | 'price' | 'empty_analysis' | 'quantity';
  quantity?: Decimal | null;
}

export interface BudgetPreview {
  totals: BudgetTotals;
  issues: BudgetIssue[];
}

export interface ResourceUsage {
  resource_id: Id;
  quantity: Decimal | null;
  partial: Decimal | null;
  unit_price?: Decimal | null;
}

export interface NodeTotals {
  id: Id;
  quantity: Decimal;
  unit_price: Decimal;
  partial: Decimal;
}

export interface AnalysisTotals {
  id: Id;
  unit_price: Decimal;
  components: ComponentTotals[];
}

export interface AnalysisPreview {
  totals: AnalysisTotals;
  issues: BudgetIssue[];
}

export interface ComponentTotals extends NodeTotals {}

export type Mutate = (edit: (workspace: Workspace) => void) => void;
export type EditBudget = (edit: (budget: Budget) => void, newResource?: Resource, catalogs?: ProjectCatalogs) => void;
export const newId = () => crypto.randomUUID();

export function createBudget(settings?: ProjectSettings | null): Budget {
  const direct_administration = settings?.direct_administration ?? false;
  return {
    id: newId(), name: 'Presupuesto base', currency: settings?.default_currency ?? 'PEN', status: 'draft',
    workday_hours: settings?.default_workday_hours ?? '8', direct_administration,
    consecutive_items: settings?.consecutive_items ?? false,
    sub_budgets: [{ id: newId(), name: '01 Infraestructura', nodes: [] }],
    analyses: [], prices: [],
    footer: direct_administration
      ? { overhead_percent: '0', profit_percent: '0', tax_percent: '18' }
      : { overhead_percent: '10', profit_percent: '7', tax_percent: '18' },
  };
}

export function amount(value?: Decimal, minimum = 2): string {
  if (value === undefined) return '—';
  const [integer, fraction = ''] = value.split('.');
  const decimals = fraction.padEnd(minimum, '0');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decimals ? `.${decimals}` : ''}`;
}
