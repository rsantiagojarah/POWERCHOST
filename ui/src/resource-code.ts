import type { Resource } from './model';
import { resourceKey } from './analysis-resources';

export function splitResourceCode(code: string): { index: string; identifier: string } | null {
  const match = /^(\d{2}(?:-\d)?)-(\d{5})$/.exec(code);
  return match ? { index: match[1], identifier: match[2] } : null;
}

export function resourceCodeColumns(resource: Pick<Resource, 'code' | 'unified_index'>) {
  return splitResourceCode(resource.code) ?? { index: resource.unified_index || '—', identifier: resource.code };
}

function firstAvailableCode(index: string, used: ReadonlySet<string>): string | null {
  for (let number = 1; number <= 99_999; number++) {
    const code = `${index}-${String(number).padStart(5, '0')}`;
    if (!used.has(code)) return code;
  }
  return null;
}

export function resolveResourceCode(
  index: string, identifier: string, resources: Resource[], current?: Resource,
): Pick<Resource, 'code' | 'unified_index'> | string {
  const previousIndex = current?.unified_index?.trim() ?? '';
  const previousIdentifier = current ? splitResourceCode(current.code)?.identifier ?? '' : '';
  if (current && index === previousIndex && identifier === previousIdentifier) {
    return { code: current.code, unified_index: current.unified_index };
  }

  const indexMatch = /^(\d{1,2})(?:-(\d))?$/.exec(index);
  if (!indexMatch) return 'El índice unificado debe tener 1 o 2 dígitos, con sufijo opcional.';
  if (identifier && (!/^\d{1,5}$/.test(identifier) || Number(identifier) === 0)) {
    return 'El Id debe tener entre 1 y 5 dígitos y ser mayor a cero.';
  }

  const unifiedIndex = `${indexMatch[1].padStart(2, '0')}${indexMatch[2] ? `-${indexMatch[2]}` : ''}`;
  const used = new Set(resources.filter((resource) => resource.id !== current?.id)
    .map(resourceKey));
  const code = identifier ? `${unifiedIndex}-${identifier.padStart(5, '0')}` : firstAvailableCode(unifiedIndex, used);
  if (code === null) return 'No quedan Id disponibles para ese índice unificado.';
  if (used.has(code)) return 'Ya existe un insumo con ese código.';
  return { code, unified_index: unifiedIndex };
}
