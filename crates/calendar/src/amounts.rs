use rust_decimal::{prelude::ToPrimitive, Decimal};

const RANGE: &str = "El calendario excede el rango numérico admitido.";

pub fn cents(value: &str) -> Result<u128, String> {
    let decimal: Decimal = value
        .parse()
        .map_err(|_| "Importe de calendario inválido.")?;
    let scaled = decimal.checked_mul(Decimal::ONE_HUNDRED).ok_or(RANGE)?;
    if scaled.fract().is_zero() {
        scaled.to_u128().ok_or_else(|| RANGE.into())
    } else {
        Err("El importe de calendario debe estar expresado en céntimos.".into())
    }
}

pub fn money(amount: u128) -> String {
    format!("{}.{:02}", amount / 100, amount % 100)
}

pub fn sum(left: &[u128], right: &[u128]) -> Result<Vec<u128>, String> {
    left.iter()
        .zip(right)
        .map(|(a, b)| a.checked_add(*b).ok_or_else(|| RANGE.into()))
        .collect()
}

pub fn allocate(amount: u128, weights: &[u128]) -> Result<Vec<u128>, String> {
    if amount == 0 {
        return Ok(vec![0; weights.len()]);
    }
    let denominator = weights
        .iter()
        .try_fold(0u128, |a, b| a.checked_add(*b).ok_or(RANGE))?;
    if denominator == 0 {
        return Err("Un importe positivo requiere tiempo laborable en el cronograma.".into());
    }
    let products = weights
        .iter()
        .map(|weight| amount.checked_mul(*weight).ok_or(RANGE))
        .collect::<Result<Vec<_>, _>>()?;
    let mut allocated: Vec<_> = products
        .iter()
        .map(|product| product / denominator)
        .collect();
    let remainder = amount - allocated.iter().sum::<u128>();
    let mut order: Vec<_> = (0..weights.len()).collect();
    order.sort_by_key(|&index| (std::cmp::Reverse(products[index] % denominator), index));
    for &index in order
        .iter()
        .take(usize::try_from(remainder).map_err(|_| RANGE)?)
    {
        allocated[index] += 1;
    }
    Ok(allocated)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reparto_exacto_del_caso_powercost() {
        let workdays = [26, 26, 25, 26, 17];
        let amounts = allocate(cents("44688.00").unwrap(), &workdays).unwrap();
        assert_eq!(amounts, [968_240, 968_240, 931_000, 968_240, 633_080]);
    }

    #[test]
    fn distribuye_el_centimo_restante_en_orden_estable() {
        assert_eq!(allocate(100, &[1, 1, 1]).unwrap(), [34, 33, 33]);
        assert!(allocate(1, &[0, 0]).is_err());
    }
}
