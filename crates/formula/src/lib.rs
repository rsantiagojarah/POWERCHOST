mod amounts;
mod coefficients;
mod grouping;
mod model;
mod source;

use powerchost_domain::{Budget, Resource};
use rust_decimal::{Decimal, RoundingStrategy};

pub use model::{
    FormulaDefinition, FormulaResult, Incidence, IndexGroup, Monomial, MonomialResult,
};

pub fn calculate_formula(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
) -> Result<FormulaResult, String> {
    evaluate(budget, resources, definition, false)
}

/// Permite inspeccionar los coeficientes antes de asignar los símbolos.
pub fn preview_formula(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
) -> Result<FormulaResult, String> {
    evaluate(budget, resources, definition, true)
}

fn percentage(amount: Decimal, total: Decimal, precision: u32) -> Result<String, String> {
    let percent = amounts::proportion(amount, total, Decimal::ONE_HUNDRED)?
        .round_dp_with_strategy(precision, RoundingStrategy::MidpointAwayFromZero);
    Ok(format!("{percent:.digits$}", digits = precision as usize))
}

fn evaluate(
    budget: &Budget,
    resources: &[Resource],
    definition: &FormulaDefinition,
    preview: bool,
) -> Result<FormulaResult, String> {
    if definition.explicit_scope && definition.sub_budget_ids.is_empty() {
        return Err("Asigna al menos un subpresupuesto para calcular.".into());
    }
    let raw = source::index_amounts(budget, resources, definition)?;
    let total = amounts::sum(raw.values().copied())?;
    if total <= Decimal::ZERO || raw.values().any(|value| *value <= Decimal::ZERO) {
        return Err("Se requieren importes positivos para calcular las incidencias.".into());
    }
    let grouped = grouping::group_indices(&raw, &definition.groups)?;
    let automatic: Vec<_>;
    let monomials = if preview && definition.monomials.is_empty() {
        automatic = grouped
            .keys()
            .map(|index| Monomial {
                symbol: String::new(),
                indices: vec![index.clone()],
            })
            .collect();
        &automatic
    } else {
        &definition.monomials
    };
    let selected = grouping::select_monomials(&grouped, monomials, preview)?;
    // En la vista interactiva se suman los factores de los representantes ya
    // redondeados. El cálculo clásico reparte directamente por monomio.
    let ordered: Vec<_> = selected
        .iter()
        .flat_map(|m| m.indices.iter().cloned())
        .collect();
    let factors: std::collections::HashMap<_, _> = if preview {
        // En empates, usar siempre el orden estable de IU del agrupamiento
        // preliminar, incluso al reordenar o combinar los monomios.
        let values: Vec<_> = grouped.values().copied().collect();
        grouped
            .keys()
            .cloned()
            .zip(coefficients::thousandths(&values, total)?)
            .collect()
    } else {
        Default::default()
    };
    let coefficients = if preview {
        selected
            .iter()
            .map(|m| coefficients::format_share(m.indices.iter().map(|id| factors[id]).sum()))
            .collect()
    } else {
        let values: Vec<_> = selected.iter().map(|monomial| monomial.amount).collect();
        coefficients::apportion(&values, total)?
    };

    let monomials: Vec<_> = selected
        .into_iter()
        .zip(coefficients)
        .map(|(monomial, coefficient)| {
            let factor_total: u16 = monomial
                .indices
                .iter()
                .filter_map(|id| factors.get(id))
                .sum();
            Ok(MonomialResult {
                percent: percentage(monomial.amount, total, 3)?,
                shares: monomial
                    .indices
                    .iter()
                    .map(|index| {
                        if factor_total > 0 {
                            percentage(factors[index].into(), factor_total.into(), 2)
                        } else {
                            percentage(grouped[index], monomial.amount, 2)
                        }
                    })
                    .collect::<Result<Vec<_>, String>>()?,
                symbol: monomial.symbol,
                indices: monomial.indices,
                amount: monomial.amount.normalize().to_string(),
                coefficient,
            })
        })
        .collect::<Result<_, String>>()?;
    let terms = monomials
        .iter()
        .filter(|row| !row.symbol.is_empty())
        .map(|row| format!("{}*({1}r/{1}0)", row.coefficient, row.symbol))
        .collect::<Vec<_>>();
    let total_coefficient = if monomials.is_empty() {
        "0.000"
    } else {
        "1.000"
    };
    let precision = if preview { 3 } else { 4 };
    let mut grouped = amounts::incidences(grouped, total, precision)?;
    if preview {
        let positions: std::collections::HashMap<_, _> = ordered
            .into_iter()
            .enumerate()
            .map(|(i, id)| (id, i))
            .collect();
        grouped.sort_by_key(|row| positions[&row.index]);
    }
    Ok(FormulaResult {
        expression: if monomials.is_empty() {
            String::new()
        } else if terms.is_empty() {
            "K =".into()
        } else {
            format!("K = {}", terms.join(" + "))
        },
        raw: amounts::incidences(raw, total, precision)?,
        grouped,
        monomials,
        total_coefficient: total_coefficient.into(),
    })
}
