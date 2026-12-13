import { useId } from 'react';
import { analysisCode, analysisGroup, type CatalogEntry } from './analysis-catalog';
import type { AnalysisFilter, AnalysisPickerFilters } from './analysis-picker-filters';
import { amount, type Project } from './model';

interface Props {
  entries: CatalogEntry[];
  selectedKey?: string;
  filters: AnalysisPickerFilters;
  group: string;
  projects: Project[];
  lockedUnit?: string;
  pending: boolean;
  onFilter: (name: AnalysisFilter, value: string) => void;
  onSelect: (key: string) => void;
  onAccept: (entry: CatalogEntry) => void;
}

export function AnalysisPickerCatalog({ entries, selectedKey, filters, group, projects, lockedUnit, pending,
  onFilter, onSelect, onAccept }: Props) {
  const groups = useId();
  const { code, description, unit, productivity } = filters.values;
  return <div className="table-scroll apu-picker-catalog analysis-picker-catalog">
    <table aria-label="Análisis disponibles">
      <colgroup><col className="analysis-column-code" /><col className="analysis-column-group" /><col />
        <col className="analysis-column-unit" /><col className="analysis-column-productivity" /></colgroup>
      <thead>
        <tr className="apu-picker-filters">
          <td><label>Código <input type="search" autoFocus value={code} disabled={pending}
            onChange={(event) => onFilter('code', event.target.value)} /></label></td>
          <td><label>Grupo <input type="search" list={groups} value={group} disabled={pending}
            onChange={(event) => onFilter('group', event.target.value)} /></label>
            <datalist id={groups}>{projects.map((project) => (
              <option key={project.id} value={analysisGroup(project)} label={project.name} />
            ))}</datalist></td>
          <td><label>Descripción <input type="search" value={description} disabled={pending}
            onChange={(event) => onFilter('description', event.target.value)} /></label></td>
          <td><label>Unidad <input type="search" value={lockedUnit ?? unit} disabled={pending || lockedUnit !== undefined}
            onChange={(event) => onFilter('unit', event.target.value)} /></label></td>
          <td><label>Rendimiento <input type="search" inputMode="decimal" value={productivity} disabled={pending}
            onChange={(event) => onFilter('productivity', event.target.value)} /></label></td>
        </tr>
        <tr><th scope="col">Código</th><th scope="col">Grupo</th><th scope="col">Descripción</th>
          <th scope="col">Unidad</th><th scope="col" className="numeric">Rendimiento</th></tr>
      </thead>
      <tbody>{entries.map((entry) => {
        const { analysis } = entry;
        const active = entry.key === selectedKey;
        return <tr key={entry.key} className={active ? 'selected' : undefined} data-current-revision={entry.local}
          onClick={() => onSelect(entry.key)} onDoubleClick={() => onAccept(entry)}>
          <td className="code" title={analysisCode(analysis)}>{analysisCode(analysis)}</td>
          <td className="analysis-picker-group" title={`${analysisGroup(entry.project)} · ${entry.project.name} · ${entry.budget.name}`}>
            {analysisGroup(entry.project)}</td>
          <td title={analysis.name}><div className="analysis-picker-name">
            {analysis.own_code && <span className="code analysis-own-code">{analysis.own_code}</span>}
            <button type="button" className="text-button" aria-pressed={active} disabled={pending}
              onClick={() => onSelect(entry.key)}>{analysis.name}</button>
          </div></td>
          <td title={analysis.unit}>{analysis.unit}</td>
          <td className="numeric" title={amount(analysis.productivity, 4)}>{amount(analysis.productivity, 4)}</td>
        </tr>;
      })}</tbody>
    </table>
    {!entries.length && <p className="empty compact">No hay análisis para estos filtros.</p>}
  </div>;
}
