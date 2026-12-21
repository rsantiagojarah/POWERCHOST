use rust_decimal::prelude::ToPrimitive;
use rust_decimal::Decimal;

use crate::amounts::proportion;

const THOUSANDTHS: u16 = 1000;

pub(crate) fn apportion(amounts: &[Decimal], total: Decimal) -> Result<Vec<String>, String> {
    Ok(thousandths(amounts, total)?
        .into_iter()
        .map(format_share)
        .collect())
}

pub(crate) fn thousandths(amounts: &[Decimal], total: Decimal) -> Result<Vec<u16>, String> {
    if amounts.is_empty() {
        return Ok(Vec::new());
    }

    let mut shares = Vec::with_capacity(amounts.len());
    let mut remainders = Vec::with_capacity(amounts.len());
    let mut remaining = THOUSANDTHS;
    let scale = Decimal::from(THOUSANDTHS);
    for (index, amount) in amounts.iter().copied().enumerate() {
        let exact_share = proportion(amount, total, scale)?;
        let floor = exact_share.floor();
        let base = floor.to_u16().ok_or_else(coefficient_error)?;
        remaining = remaining.checked_sub(base).ok_or_else(coefficient_error)?;
        let remainder = exact_share
            .checked_sub(floor)
            .ok_or_else(coefficient_error)?;
        shares.push(base);
        remainders.push((index, remainder));
    }

    let remaining = usize::from(remaining);
    if remaining > remainders.len() {
        return Err(coefficient_error());
    }
    // En un empate favorece el orden de los monomios en la definición.
    remainders.sort_by(|(left, a), (right, b)| b.cmp(a).then_with(|| left.cmp(right)));
    for (index, _) in remainders.into_iter().take(remaining) {
        shares[index] += 1;
    }
    Ok(shares)
}

pub(crate) fn format_share(share: u16) -> String {
    format!("{}.{:03}", share / THOUSANDTHS, share % THOUSANDTHS)
}

fn coefficient_error() -> String {
    "Las incidencias no se pudieron distribuir en coeficientes que sumen 1.000.".into()
}
