import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptStructure } from '../ui/src/formula-structure.ts';

const old = { groups: [{ representative: '34', members: ['29'] }],
  monomials: [{ symbol: 'G', indices: ['34', '39'] }, { symbol: 'J', indices: ['47'] }] };

test('agregar subpresupuesto mantiene grupos, orden y símbolos y da monomio al IU nuevo', () => {
  const next = adaptStructure(old, ['05','29','34','39','47']);
  assert.deepEqual(next.groups, old.groups);
  assert.deepEqual(next.monomials, [...old.monomials, { symbol: '', indices: ['05'] }]);
});

test('retirar hijo conserva el representante y retirar al representante libera el hijo', () => {
  assert.deepEqual(adaptStructure(old, ['34','39','47']), { groups: [], monomials: old.monomials });
  assert.deepEqual(adaptStructure(old, ['29','47']), {
    groups: [], monomials: [old.monomials[1], { symbol: '', indices: ['29'] }],
  });
  assert.deepEqual(old.groups[0].members,['29']);
});

test('conservar generación automática si aún no se editaron los monomios', () => {
  assert.deepEqual(adaptStructure({ groups: old.groups, monomials: [] },['29','34','47']),
    {groups: old.groups, monomials: []});
});
