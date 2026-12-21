use rust_decimal::Decimal;

const FOUR_DECIMALS: u128 = 10_000;
const DURATION_ERROR: &str = "La duración está fuera del rango permitido.";

/// Returns days per crew at four decimals and whole planned working days.
pub fn planned_time(
    quantity: &str,
    productivity: &str,
    crews: u32,
) -> Result<(String, u32), String> {
    if crews == 0 {
        return Err("Ingresa al menos una cuadrilla.".into());
    }
    let quantity = Decimal::from_str_exact(quantity.trim())
        .ok()
        .filter(|amount| *amount >= Decimal::ZERO)
        .ok_or("Ingresa un metrado válido mayor o igual a cero.")?;
    if quantity.is_zero() {
        return Ok(("0.0000".into(), 0));
    }
    let productivity = Decimal::from_str_exact(productivity.trim())
        .ok()
        .filter(|value| *value > Decimal::ZERO)
        .ok_or("Ingresa un rendimiento positivo válido.")?;

    let (whole, remainder, round_up) = scaled_time(quantity, productivity)?;
    let crew_scale = u128::from(crews) * FOUR_DECIMALS;
    let days = whole / crew_scale + u128::from(whole % crew_scale != 0 || remainder);
    let days = u32::try_from(days).map_err(|_| DURATION_ERROR.to_string())?;
    let displayed = whole + u128::from(round_up);
    let time = format!(
        "{}.{:04}",
        displayed / FOUR_DECIMALS,
        displayed % FOUR_DECIMALS
    );
    Ok((time, days))
}

// Integer division of the two decimal coefficients, keeping the discarded remainder.
// This makes an arbitrarily small positive fraction add a day at an integer boundary.
fn scaled_time(quantity: Decimal, productivity: Decimal) -> Result<(u128, bool, bool), String> {
    let numerator = quantity.mantissa() as u128;
    let denominator = productivity.mantissa() as u128;
    let mut scale = i64::from(productivity.scale()) + 4 - i64::from(quantity.scale());
    let mut denominator = denominator;
    if scale < 0 {
        let Some(scaled) = denominator.checked_mul(10_u128.pow((-scale) as u32)) else {
            // The numerator has at most 96 bits, so even half this divisor exceeds it.
            return Ok((0, true, false));
        };
        denominator = scaled;
        scale = 0;
    }
    let mut whole = numerator / denominator;
    let mut remainder = numerator % denominator;
    for _ in 0..scale {
        remainder *= 10;
        whole = whole
            .checked_mul(10)
            .and_then(|value| value.checked_add(remainder / denominator))
            .ok_or(DURATION_ERROR)?;
        remainder %= denominator;
    }
    Ok((whole, remainder > 0, remainder >= denominator - remainder))
}
