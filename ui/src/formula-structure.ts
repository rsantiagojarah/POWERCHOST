import type { FormulaDefinition } from './planning-api';

type Structure = Pick<FormulaDefinition, 'groups' | 'monomials'>;

// Conservar solo relaciones que sigan teniendo ambos extremos en el alcance.
export function adaptStructure(previous: Structure, indices: string[]): Structure {
  const available = new Set(indices);
  const groups = previous.groups.map(group => ({
    representative: group.representative.trim(),
    members: group.members.map(id => id.trim()).filter(id => available.has(id)),
  })).filter(group => available.has(group.representative) && group.members.length);
  if (!previous.monomials.length) return { groups, monomials: [] };
  for (const group of groups) for (const id of group.members) available.delete(id);
  const monomials = previous.monomials.map(row => ({
    symbol: row.symbol, indices: row.indices.map(id => id.trim()).filter(id => available.has(id)),
  })).filter(row => row.indices.length);
  for (const row of monomials) for (const id of row.indices) available.delete(id);
  for (const id of available) monomials.push({ symbol: '', indices: [id] });
  return { groups, monomials };
}
