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
  budgets: Budget[];
}

export interface Budget {
  id: Id;
  name: string;
  currency: string;
  status: 'draft' | 'closed';
  workday_hours: Decimal;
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
  mode: 'quantity' | 'crew' | 'percent_labor';
  factor: Decimal;
}

export interface Footer {
  overhead_percent: Decimal;
  profit_percent: Decimal;
  tax_percent: Decimal;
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
export type EditBudget = (edit: (budget: Budget) => void, newResource?: Resource) => void;
export const newId = () => crypto.randomUUID();

export function createBudget(): Budget {
  return {
    id: newId(), name: 'Presupuesto base', currency: 'PEN', status: 'draft',
    workday_hours: '8', sub_budgets: [{ id: newId(), name: '01 Infraestructura', nodes: [] }],
    analyses: [], prices: [],
    footer: { overhead_percent: '0', profit_percent: '0', tax_percent: '0' },
  };
}

export function amount(value?: Decimal, minimum = 2): string {
  if (value === undefined) return '—';
  const [integer, fraction = ''] = value.split('.');
  const decimals = fraction.padEnd(minimum, '0');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decimals ? `.${decimals}` : ''}`;
}
