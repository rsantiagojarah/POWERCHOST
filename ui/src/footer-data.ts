import { newId, type Budget, type Footer, type FooterLine, type FooterScope } from './model';

export function classicFooterLines(footer: Footer, directAdministration: boolean): FooterLine[] {
  return [
    line('CD', 'Costo directo', 'CD', '', '', true),
    line('GG', 'Gastos generales', 'GG', footer.overhead_percent, 'CD*%/100'),
    line('UT', 'Utilidad', 'UT', footer.profit_percent, 'CD*%/100'),
    line('ST', 'Subtotal', 'ST', '', 'CD+GG+UT', true),
    line('IGV', 'IGV', 'IGV', footer.tax_percent, directAdministration ? '0' : 'ST*%/100'),
    line('PT', 'Presupuesto total', 'PT', '', 'ST+IGV', true),
  ];
}

// El pie describe el aporte posible. Cada fórmula conserva su propio IU para GG y UT.
export function polynomialRole(line: FooterLine) {
  const key = line.variable.toUpperCase();
  if (key === 'CD') return 'Por insumos';
  if (key === 'ST') return 'Sin sumar';
  if (key === 'IGV' || key === 'PT') return 'Excluido';
  if (line.ignore_in_polynomial) return 'Ignorado';
  if (key === 'GG' || key === 'UT') return 'GG + UT';
  return '—';
}

export function resolvedFooter(budget: Budget): Footer {
  const footer = { scope: 'shared' as FooterScope, lines: [], sub_footers: [], ...budget.footer };
  if (!footer.lines?.length) footer.lines = classicFooterLines(footer, Boolean(budget.direct_administration));
  return footer;
}

export function directAdministrationLines(footer: Footer): FooterLine[] {
  return [
    line('CD', 'Costo directo', 'CD', '', '', true),
    line('GG', 'Gastos generales', 'GG', footer.overhead_percent, 'CD*%/100'),
    line('EXTRA', '', 'EX', '', ''),
    line('PT', 'Presupuesto total', 'PT', '', 'CD+GG+EX', true),
  ];
}

export function cloneFooterLines(lines: FooterLine[]): FooterLine[] {
  return lines.map((item) => ({
    ...item,
    breakdown: item.breakdown ? { rows: item.breakdown.rows.map((row) => ({ ...row })) } : item.breakdown,
  }));
}

// Solo se llama desde una edición. La lectura usa activeLines sin mutar el presupuesto.
export function activeFooterLines(footer: Footer, subBudgetId?: string): FooterLine[] {
  if (footer.scope === 'per_sub_budget' && subBudgetId) {
    const designs = footer.sub_footers ??= [];
    const existing = designs.find(item => item.sub_budget_id === subBudgetId);
    if (existing) return existing.lines;
    const lines = cloneFooterLines(footer.lines ?? []);
    designs.push({ sub_budget_id: subBudgetId, lines });
    return lines;
  }
  return footer.lines ??= [];
}

export function applyScope(footer: Footer, scope: FooterScope, subBudgetIds: string[]): Footer {
  const next = { ...footer, lines: footer.lines?.length ? footer.lines : classicFooterLines(footer, false) };
  if (scope === 'shared' || (scope === 'per_sub_budget' &&
      ((footer.scope ?? 'shared') === 'shared' || !next.sub_footers?.length))) {
    next.sub_footers = subBudgetIds.map((sub_budget_id) => ({
      sub_budget_id, lines: cloneFooterLines(next.lines!),
    }));
  }
  next.scope = scope;
  return next;
}

export function activeLines(footer: Footer, subBudgetId?: string): FooterLine[] {
  if (footer.scope === 'summary_only' && subBudgetId) {
    const direct = footer.lines?.find(line => line.variable.toUpperCase() === 'CD');
    return [direct ? { ...direct, kind: 'calculation', formula: '', percent: '' } : classicFooterLines(footer, false)[0]];
  }
  if (footer.scope === 'per_sub_budget' && subBudgetId) {
    return footer.sub_footers?.find((item) => item.sub_budget_id === subBudgetId)?.lines ?? footer.lines ?? [];
  }
  return footer.lines ?? [];
}

// El selector de fórmula y la vista de pie deben evaluar el mismo subpresupuesto.
export function budgetForFooter(budget: Budget, subBudgetId: string): Budget {
  if (!subBudgetId) return budget;
  const footer = resolvedFooter(budget);
  return {
    ...budget,
    sub_budgets: budget.sub_budgets.filter(s => s.id === subBudgetId),
    footer: { ...footer, lines: activeLines(footer, subBudgetId), sub_footers: [] },
  };
}

export function nextVariable(lines: FooterLine[]): string {
  const used = new Set(lines.map((line) => line.variable.toUpperCase()));
  for (let index = 1; index < 100; index += 1) {
    const variable = `L${index}`;
    if (!used.has(variable)) return variable;
  }
  return newId().slice(0, 6).toUpperCase();
}

export function amountInWords(amount: string, currency: string): string {
  const [wholeText, fraction = '0'] = amount.split('.');
  const whole = Number(wholeText || '0');
  const cents = `${fraction}00`.slice(0, 2);
  const unit = currency === 'USD' ? (whole === 1 ? 'DOLAR' : 'DOLARES') : (whole === 1 ? 'SOL' : 'SOLES');
  return `${integerWords(whole)} CON ${cents}/100 ${unit}`;
}

function line(id: string, description: string, variable: string, percent: string, formula: string, bold = false): FooterLine {
  return { id, kind: 'calculation', description, variable, percent, formula, bold, indent: 0, ignore_in_polynomial: false };
}

function integerWords(value: number): string {
  if (!value) return 'CERO';
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor(value / 1_000) % 1_000;
  const rest = value % 1_000;
  return [
    millions ? (millions === 1 ? 'UN MILLON' : `${groupWords(millions)} MILLONES`) : '',
    thousands ? (thousands === 1 ? 'MIL' : `${groupWords(thousands)} MIL`) : '',
    rest ? groupWords(rest) : '',
  ].filter(Boolean).join(' ');
}

function groupWords(value: number): string {
  const hundreds = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
  const units = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUN', 'VEINTIDOS', 'VEINTITRES', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISEIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
  const tens = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const hundred = Math.floor(value / 100);
  const rest = value % 100;
  const head = hundred === 1 && rest === 0 ? 'CIEN' : hundreds[hundred];
  const tail = rest < 30 ? units[rest] : `${tens[Math.floor(rest / 10)]}${rest % 10 ? ` Y ${units[rest % 10]}` : ''}`;
  return [head, tail].filter(Boolean).join(' ');
}
