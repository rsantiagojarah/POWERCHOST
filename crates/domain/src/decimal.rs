use rust_decimal::{Decimal, RoundingStrategy};

pub(crate) const QUANTITY_SCALE: usize = 6;
pub(crate) const MONEY_SCALE: usize = 2;

pub(crate) fn parse(value: &str, scale: usize, field: &str) -> Result<Decimal, String> {
    let (whole, fraction) = match value.split_once('.') {
        Some((whole, fraction)) if !fraction.is_empty() => (whole, fraction),
        Some(_) => return Err(format!("{field}: ingrese los decimales después del punto.")),
        None => (value, ""),
    };
    if whole.is_empty()
        || !whole
            .bytes()
            .chain(fraction.bytes())
            .all(|byte| byte.is_ascii_digit())
    {
        return Err(format!(
            "{field}: ingrese un número no negativo con punto decimal."
        ));
    }
    if fraction.len() > scale {
        return Err(format!("{field}: se admiten hasta {scale} decimales."));
    }
    Decimal::from_str_exact(value).map_err(|_| format!("{field}: el número está fuera de rango."))
}

pub(crate) fn positive(value: &str, field: &str) -> Result<Decimal, String> {
    let number = parse(value, QUANTITY_SCALE, field)?;
    if number.is_zero() {
        return Err(format!("{field}: ingrese un número mayor que cero."));
    }
    Ok(number)
}

pub(crate) fn add(left: Decimal, right: Decimal, field: &str) -> Result<Decimal, String> {
    left.checked_add(right).ok_or_else(|| out_of_range(field))
}

pub(crate) fn multiply(left: Decimal, right: Decimal, field: &str) -> Result<Decimal, String> {
    left.checked_mul(right).ok_or_else(|| out_of_range(field))
}

pub(crate) fn divide(left: Decimal, right: Decimal, field: &str) -> Result<Decimal, String> {
    if right.is_zero() {
        return Err(format!("{field}: el divisor debe ser mayor que cero."));
    }
    left.checked_div(right).ok_or_else(|| out_of_range(field))
}

pub(crate) fn rounded_money(amount: Decimal) -> Decimal {
    amount.round_dp_with_strategy(MONEY_SCALE as u32, RoundingStrategy::MidpointAwayFromZero)
}

pub(crate) fn percent(base: Decimal, rate: Decimal, field: &str) -> Result<Decimal, String> {
    let fraction = divide(rate, Decimal::ONE_HUNDRED, field)?;
    Ok(rounded_money(multiply(base, fraction, field)?))
}

pub(crate) fn money(amount: Decimal) -> String {
    format!("{amount:.2}")
}

fn out_of_range(field: &str) -> String {
    format!("{field}: el resultado está fuera de rango.")
}
