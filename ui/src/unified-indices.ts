import type { ProjectCatalogs, Resource, UnifiedIndex } from './model';
import { splitResourceCode } from './resource-code';

// INEI, R. J. N.° 016-2026-INEI, Anexo 1; base diciembre 2025 = 100.
// https://cdn.www.gob.pe/uploads/document/file/9315744/4025211-r-j-n-016-2026-inei-cambio-de-base-dic-2025-iupc.pdf
const relation: readonly (readonly [string, string])[] = [
  ['01', 'Aceite y lubricante'],
  ['02', 'Acero de construcción liso'],
  ['03', 'Acero de construcción corrugado'],
  ['04', 'Agregado fino'],
  ['05', 'Agregado grueso'],
  ['06', 'Alambre y cable de cobre desnudo'],
  ['07', 'Alambre y cable tipo TW, THW, LSOH'],
  ['08', 'Alambre y cable tipo WP, CPI'],
  ['09', 'Alcantarilla metálica y guardavías'],
  ['10', 'Aparato sanitario con grifería'],
  ['11', 'Artefacto de alumbrado exterior'],
  ['12', 'Artefacto de alumbrado interior'],
  ['13', 'Asfalto'],
  ['14', 'Baldosa acústica'],
  ['16', 'Baldosa vinílica y PVC'],
  ['17', 'Bloque y ladrillo'],
  ['18', 'Cable telefónico y de red'],
  ['19', 'Cable NYY, N2XY, NPT, N2XOH, N2XSY'],
  ['20', 'Cemento asfáltico'],
  ['21', 'Cemento Portland e hidráulico'],
  ['24', 'Cerámica y porcelanato'],
  ['26', 'Cerrajería'],
  ['27', 'Detonante'],
  ['28', 'Dinamita'],
  ['30', 'Dólar más inflación mercado USA'],
  ['31', 'Prefabricado de concreto'],
  ['32', 'Flete terrestre'],
  ['33', 'Flete aéreo'],
  ['34', 'Gasohol y gasolina'],
  ['37', 'Herramienta manual'],
  ['38', 'Hormigón y afirmado'],
  ['39', 'Índice de Precios al Consumidor (INEI)'],
  ['40', 'Loseta y terrazo'],
  ['41', 'Madera nacional en tiras para piso'],
  ['42', 'Madera importada para encofrado y carpintería'],
  ['43', 'Madera nacional para encofrado y carpintería'],
  ['44', 'Madera terciada nacional'],
  ['46', 'Malla de acero'],
  ['47', 'Mano de obra (incluye leyes sociales)'],
  ['47-1', 'Mano de obra de alta especialización (incluye leyes sociales)'],
  ['48', 'Maquinaria y equipo de construcción liviano'],
  ['49', 'Maquinaria y equipo de construcción pesado'],
  ['50', 'Marco y tapa de fierro'],
  ['51', 'Perfil de acero al carbono'],
  ['52', 'Perfil de aluminio'],
  ['53', 'Petróleo diésel'],
  ['54', 'Pintura látex'],
  ['55', 'Pintura temple'],
  ['56', 'Plancha de acero LAC'],
  ['57', 'Plancha de acero LAF'],
  ['59', 'Plancha de fibrocemento y yeso'],
  ['60', 'Plancha de poliuretano, poliestireno y termoaislante'],
  ['61', 'Plancha galvanizada'],
  ['62', 'Poste de concreto'],
  ['65', 'Tubería de acero negro y/o galvanizado'],
  ['66', 'Tubería de PVC para la red de agua potable y alcantarillado'],
  ['68', 'Tubería de cobre'],
  ['71', 'Tubería de hierro fundido y dúctil'],
  ['72', 'Tubería de PVC para redes interiores'],
  ['77', 'Válvula de bronce y latón'],
  ['78', 'Válvula de hierro y acero'],
  ['79', 'Vidrio'],
  ['80', 'Concreto premezclado'],
  ['81', 'Aditivo de concreto y similar'],
  ['82', 'Alambre y cable de aluminio'],
  ['83', 'Implemento y accesorio de seguridad'],
  ['84', 'Madera terciada importada'],
  ['85', 'Perfil de acero galvanizado'],
  ['86', 'Pintura esmalte y epóxica'],
  ['87', 'Plancha con cubierta aluzinc'],
  ['88', 'Plancha y cobertura plástica'],
  ['89', 'Poste y tubería de fibra de vidrio'],
  ['90', 'Tubería de polietileno'],
  ['91', 'Geomembrana y geotextil'],
  ['92', 'Flete fluvial'],
  ['93', 'Bienes y servicios auxiliares'],
  ['94', 'Encofrado y andamio prefabricado'],
  ['95', 'Equipamiento permanente de obra'],
];

export const officialUnifiedIndices: readonly UnifiedIndex[] = relation.map(([code, name]) =>
  ({ code, name, source: 'inei-2026' }));
const officialCodes = new Set(officialUnifiedIndices.map(({ code }) => code));

export function normalizeUnifiedIndex(value: string): string | null {
  const match = /^(\d{1,2})(?:-(\d))?$/.exec(value.trim());
  return match ? `${match[1].padStart(2, '0')}${match[2] ? `-${match[2]}` : ''}` : null;
}

export function prepareUnifiedIndexCatalogs(catalogs?: ProjectCatalogs): ProjectCatalogs {
  const custom = (catalogs?.unified_indices ?? []).filter(({ code, source }) =>
    source === 'custom' && !officialCodes.has(code));
  return {
    clients: catalogs?.clients ?? [], locations: catalogs?.locations ?? [], ...catalogs,
    unified_indices: [...officialUnifiedIndices, ...custom.sort((a, b) => a.code.localeCompare(b.code))],
  };
}

export function validateResourceIndex(value: string, catalogs: ProjectCatalogs, previous?: string | null): string {
  const code = normalizeUnifiedIndex(value);
  if (!code) return 'El índice unificado debe tener 1 o 2 dígitos, con un sufijo como 47-1 si corresponde.';
  if (value.trim() === previous?.trim()) return code;
  if (!catalogs.unified_indices?.some((entry) => entry.code === code)) {
    return `El índice unificado ${code} no está en el catálogo vigente o propio.`;
  }
  return code;
}

export function addUnifiedIndex(catalogs: ProjectCatalogs, value: string, name: string): ProjectCatalogs | string {
  const code = normalizeUnifiedIndex(value);
  if (!code) return 'Indica un código de índice de 1 o 2 dígitos, con sufijo opcional.';
  if (!name.trim()) return 'Completa el nombre del índice.';
  if (catalogs.unified_indices?.some((entry) => entry.code === code)) return `El índice ${code} ya existe.`;
  return { ...catalogs, unified_indices: [...(catalogs.unified_indices ?? []),
    { code, name: name.trim(), source: 'custom' }] };
}

export function editUnifiedIndex(catalogs: ProjectCatalogs, code: string, name: string): ProjectCatalogs | string {
  const entry = catalogs.unified_indices?.find((item) => item.code === code);
  if (!entry) return 'El índice ya no existe.';
  if (entry.source !== 'custom' || officialCodes.has(code)) return 'Un índice oficial no se puede modificar.';
  if (!name.trim()) return 'Completa el nombre del índice.';
  return { ...catalogs, unified_indices: catalogs.unified_indices?.map((item) =>
    item.code === code ? { ...item, name: name.trim() } : item) };
}

export function unifiedIndexUsed(resources: readonly Pick<Resource, 'code' | 'unified_index'>[], code: string): boolean {
  return resources.some(({ unified_index, code: resourceCode }) =>
    normalizeUnifiedIndex(unified_index ?? '') === code || splitResourceCode(resourceCode.trim())?.index === code);
}

export function removeUnifiedIndex(catalogs: ProjectCatalogs, code: string,
  resources: readonly Pick<Resource, 'code' | 'unified_index'>[]): ProjectCatalogs | string {
  const entry = catalogs.unified_indices?.find((item) => item.code === code);
  if (!entry) return 'El índice ya no existe.';
  if (entry.source !== 'custom' || officialCodes.has(code)) return 'Un índice oficial no se puede eliminar.';
  if (unifiedIndexUsed(resources, code)) {
    return 'El índice está usado por un insumo.';
  }
  return { ...catalogs, unified_indices: catalogs.unified_indices?.filter((item) => item.code !== code) };
}
