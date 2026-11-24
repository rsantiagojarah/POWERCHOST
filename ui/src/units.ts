export interface UnitChoice {
  code: string;
  description: string;
  value: string;
}

const standardUnits = [
  ['M', 'Metro'],
  ['M2', 'Metro cuadrado'],
  ['M3', 'Metro cúbico'],
  ['GLB', 'Global'],
  ['HM', 'Hora máquina'],
  ['HH', 'Hora hombre'],
  ['KG', 'Kilogramo'],
  ['UND', 'Unidad'],
  ['BOL', 'Bolsa'],
  ['MES', 'Mes'],
  ['DIA', 'Día'],
] as const;

const aliases = new Map([
  ['M²', 'M2'],
  ['M³', 'M3'],
  ['M^2', 'M2'],
  ['M^3', 'M3'],
  ['DÍA', 'DIA'],
]);

function unitKey(value: string): string {
  const key = value.trim().normalize('NFC').toLocaleUpperCase('es');
  return aliases.get(key) ?? key;
}

export function unitChoices(existing: readonly string[] = [], current?: string | null): UnitChoice[] {
  const choices = new Map<string, UnitChoice>(standardUnits.map(([code, description]) =>
    [code, { code, description, value: code }]));

  for (const unit of existing) {
    const value = unit.trim();
    if (!value || value.includes('%')) continue;
    const key = unitKey(value);
    if (!choices.has(key)) choices.set(key, { code: value, description: '', value });
  }

  if (current && current.trim()) {
    const key = unitKey(current);
    const choice = choices.get(key);
    choices.set(key, {
      code: choice?.code ?? current.trim(),
      description: choice?.description ?? '',
      value: current,
    });
  }

  return Array.from(choices.values());
}
