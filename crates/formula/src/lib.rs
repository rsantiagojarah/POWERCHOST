mod amounts;
mod coefficients;
mod grouping;
mod model;
mod source;

use powerchost_domain::{Budget, Resource};

pub use model::{
    FormulaDefinition, FormulaResult, Incidence, IndexGroup, Monomial, MonomialResult,
};

pub fn calculate_formula(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
) -> Result<FormulaResult, String> {
    let raw = source::index_amounts(budget, resources, definition)?;
    let total = amounts::sum(raw.values().copied())?;
    let grouped = grouping::group_indices(&raw, &definition.groups)?;
    let selected = grouping::select_monomials(&grouped, &definition.monomials)?;
    let values: Vec<_> = selected.iter().map(|monomial| monomial.amount).collect();
    let coefficients = coefficients::apportion(&values, total)?;

    let monomials: Vec<_> = selected
        .into_iter()
        .zip(coefficients)
        .map(|(monomial, coefficient)| MonomialResult {
            symbol: monomial.symbol,
            indices: monomial.indices,
            amount: monomial.amount.normalize().to_string(),
            coefficient,
        })
        .collect();
    let total_coefficient = if monomials.is_empty() {
        "0.000"
    } else {
        "1.000"
    };
    Ok(FormulaResult {
        raw: amounts::incidences(raw, total)?,
        grouped: amounts::incidences(grouped, total)?,
        monomials,
        total_coefficient: total_coefficient.into(),
    })
}
