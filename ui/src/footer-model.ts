import type { Decimal, Id } from './model';

export type FooterScope = 'summary_only' | 'shared' | 'per_sub_budget';
export type FooterLineKind = 'calculation' | 'breakdown' | 'separator' | 'thick_separator';
export type FooterBreakdownKind = 'title' | 'resource' | 'analysis';

export interface Footer {
  overhead_percent: Decimal;
  profit_percent: Decimal;
  tax_percent: Decimal;
  scope?: FooterScope;
  lines?: FooterLine[];
  sub_footers?: SubFooter[];
}

export interface SubFooter {
  sub_budget_id: Id;
  lines: FooterLine[];
}

export function footerResourceIds(footer?: Footer) {
  const ids = new Set<Id>();
  const designs = [footer?.lines, ...(footer?.sub_footers ?? []).map(item => item.lines)];
  for (const lines of designs) for (const line of lines ?? []) {
    for (const row of line.breakdown?.rows ?? []) if (row.resource_id) ids.add(row.resource_id);
  }
  return ids;
}

export interface FooterLine {
  id: Id;
  kind: FooterLineKind;
  description: string;
  variable: string;
  percent: Decimal;
  formula: string;
  bold?: boolean;
  indent?: number;
  ignore_in_polynomial?: boolean;
  breakdown?: FooterBreakdown | null;
}

export interface FooterBreakdown {
  rows: FooterBreakdownRow[];
}

export interface FooterBreakdownRow {
  id: Id;
  kind: FooterBreakdownKind;
  code: string;
  description: string;
  unit: string;
  people: Decimal;
  time: Decimal;
  participation: Decimal;
  quantity: Decimal;
  price: Decimal;
  resource_id?: Id | null;
  analysis_id?: Id | null;
}

export interface FooterLineTotals {
  id: Id;
  amount: Decimal;
  pending: boolean;
  details?: { id: Id; quantity: string | null; price: string | null; partial: string | null }[];
}
