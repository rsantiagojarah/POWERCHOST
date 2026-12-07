import { amount } from './model';
import type { FormulaResult } from './planning-api';

type ResultProps = { result: FormulaResult; currency: string };

export function FormulaIncidences({ result, currency }: ResultProps) {
  const indices = [
    { title: 'Incidencia preliminar', rows: result.raw },
    { title: 'Incidencia agrupada', rows: result.grouped },
  ];
  return (
    <div className="formula-incidences">
      {indices.map(({ title, rows }) => (
        <section className="formula-result" key={title}>
          <h4>{title}</h4>
          <div className="table-scroll"><table aria-label={title}>
            <thead><tr><th>Índice</th><th className="numeric">Importe ({currency})</th><th className="numeric">% incidencia</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.index}>
              <td className="code">{row.index}</td><td className="numeric">{amount(row.amount)}</td>
              <td className="numeric">{amount(row.percent, 0)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>
      ))}
    </div>
  );
}

export function FormulaCoefficients({ result, currency }: ResultProps) {
  return (
    <section className="formula-result">
      <h4>Coeficientes</h4>
      <div className="table-scroll"><table aria-label="Coeficientes de monomios">
        <thead><tr><th>Monomio</th><th>Índices</th><th className="numeric">Importe ({currency})</th><th className="numeric">Coeficiente</th></tr></thead>
        <tbody>{result.monomials.map((row) => <tr key={row.symbol}>
          <td className="code">{row.symbol}</td><td>{row.indices.join(', ')}</td>
          <td className="numeric">{amount(row.amount)}</td><td className="numeric">{amount(row.coefficient, 0)}</td>
        </tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={3}>Suma de coeficientes</th><td className="numeric">{amount(result.total_coefficient, 0)}</td></tr></tfoot>
      </table></div>
    </section>
  );
}
