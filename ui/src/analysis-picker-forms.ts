import { analysisCode, analysisGroup, type AnalysisData } from './analysis-catalog';
import type { OpenDialog } from './dialog';
import { newId, type Analysis, type Budget, type Project } from './model';
import { analysisUnitKey } from './node-actions';
import { duplicateAnalysis } from './structure';
import { unitChoices } from './units';

interface FormContext {
  budget: Budget;
  project: Project;
  open: OpenDialog;
}

function identityFields(project: Project, analysis?: Analysis) {
  return [
    { name: 'group', label: 'Grupo', value: analysisGroup(project), readOnly: true },
    { name: 'code', label: 'Código del análisis', value: analysisCode(analysis), readOnly: true },
  ];
}

export function openNewAnalysis({ budget, project, open }: FormContext, unit: string | undefined,
  source: Analysis | undefined, confirm: (analysis: Analysis) => Promise<void>) {
  const unitValue = source?.unit ?? unit ?? 'm²';
  const draft = source ? duplicateAnalysis(source) :
    { id: newId(), name: '', unit: unitValue, productivity: '1', components: [] };
  open({
    title: source ? 'Duplicar análisis' : 'Nuevo análisis',
    action: 'Aceptar',
    fields: [
      { name: 'name', label: 'Nombre del análisis', value: draft.name },
      { name: 'unit', label: 'Unidad', value: unitValue,
        options: unit === undefined ? undefined : [{ value: unitValue, label: unitValue }],
        unitChoices: unit === undefined ? unitChoices(budget.analyses.map((analysis) => analysis.unit), unitValue) : undefined },
      { name: 'own_code', label: 'Código propio', required: false },
      ...identityFields(project),
    ],
    async apply({ name, unit: nextUnit, own_code }) {
      if (unit !== undefined && analysisUnitKey(nextUnit) !== analysisUnitKey(unit)) {
        return `El análisis requiere la unidad ${unit}.`;
      }
      await confirm({ ...draft, name, unit: nextUnit, own_code });
    },
  });
}

export function openAnalysisData({ budget, project, open }: FormContext, analysis: Analysis, confirm: (data: AnalysisData) => void) {
  open({
    title: 'Editar datos del análisis',
    action: 'Aceptar',
    fields: [
      { name: 'name', label: 'Nombre del análisis', value: analysis.name },
      { name: 'unit', label: 'Unidad', value: analysis.unit,
        unitChoices: unitChoices(budget.analyses.map((entry) => entry.unit), analysis.unit) },
      { name: 'own_code', label: 'Código propio', value: analysis.own_code, required: false },
      ...identityFields(project, analysis),
    ],
    apply({ name, unit, own_code }) { confirm({ name, unit, own_code }); },
  });
}
