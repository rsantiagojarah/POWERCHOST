use std::collections::BTreeMap;

use rust_decimal::{Decimal, RoundingStrategy};

use crate::Incidence;

pub(crate) type IndexAmounts = BTreeMap<String, Decimal>;

pub(crate) fn add(left: Decimal, right: Decimal) -> Result<Decimal, String> {
    left.checked_add(right).ok_or_else(out_of_range)
}

pub(crate) fn sum(mut amounts: impl Iterator<Item = Decimal>) -> Result<Decimal, String> {
    amounts.try_fold(Decimal::ZERO, add)
}

pub(crate) fn proportion(
    amount: Decimal,
    total: Decimal,
    scale: Decimal,
) -> Result<Decimal, String> {
    amount
        .checked_div(total)
        .and_then(|fraction| fraction.checked_mul(scale))
        .ok_or_else(out_of_range)
}

pub(crate) fn incidences(
    index_amounts: IndexAmounts,
    total: Decimal,
    precision: u32,
) -> Result<Vec<Incidence>, String> {
    index_amounts
        .into_iter()
        .map(|(index, amount)| {
            let percent = proportion(amount, total, Decimal::ONE_HUNDRED)?
                .round_dp_with_strategy(precision, RoundingStrategy::MidpointAwayFromZero);
            Ok(Incidence {
                index,
                amount: amount.normalize().to_string(),
                percent: format!("{percent:.digits$}", digits = precision as usize),
            })
        })
        .collect()
}

fn out_of_range() -> String {
    "Los importes de la fórmula polinómica están fuera de rango.".into()
}
