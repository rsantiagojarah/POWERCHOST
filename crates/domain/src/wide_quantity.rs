use std::str::FromStr;

use num_bigint::BigInt;
use rust_decimal::Decimal;

// Bound the memory used by imported graphs with very long chains of factors.
const MAX_DIGITS: usize = 4096;
const LIMIT_ERROR: &str = "El desagregado de subpartidas supera el límite de precisión permitido.";

/// Exact decimal, including intermediate totals larger than Decimal.
#[derive(Clone, Debug)]
pub(crate) struct WideQuantity {
    digits: BigInt,
    scale: usize,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn limites_de_precision_fallan_sin_afectar_factores_validos() {
        let small = WideQuantity::from_decimal(Decimal::from_str("0.000001").unwrap());
        let mut current = WideQuantity::from_decimal(Decimal::ONE);
        for _ in 0..682 {
            current = current.multiply(&small).unwrap();
        }
        assert!(current
            .multiply(&small)
            .unwrap_err()
            .contains("límite de precisión"));
        let zero = WideQuantity::zero();
        assert!(current.multiply(&zero).unwrap().is_zero());
    }

    #[test]
    fn evita_redondear_dos_veces_al_redondear_importe() {
        let below = WideQuantity {
            digits: BigInt::from_str("4999999999999999999999999999").unwrap(),
            scale: 30,
        };
        let above = WideQuantity {
            digits: BigInt::from_str("5000000000000000000000000001").unwrap(),
            scale: 30,
        };
        assert_eq!(below.money().unwrap(), "0.00");
        assert_eq!(above.money().unwrap(), "0.01");
        assert_eq!(
            crate::decimal::money(crate::decimal::rounded_money(
                below.as_decimal("importe").unwrap()
            )),
            "0.00"
        );
        assert_eq!(
            crate::decimal::money(crate::decimal::rounded_money(
                above.as_decimal("importe").unwrap()
            )),
            "0.01"
        );
        let negative = WideQuantity {
            digits: -above.digits.clone(),
            scale: above.scale,
        };
        assert_eq!(negative.money().unwrap(), "-0.01");
        assert_eq!(
            crate::decimal::money(crate::decimal::rounded_money(
                negative.as_decimal("importe").unwrap()
            )),
            "-0.01"
        );
    }

    #[test]
    fn normaliza_miles_de_ceros_y_conserva_signo() {
        let mut value = WideQuantity {
            digits: BigInt::from_str(&format!("-5{}", "0".repeat(4090))).unwrap(),
            scale: 4090,
        };
        value.normalize();
        assert_eq!(value.digits, BigInt::from(-5));
        assert_eq!(value.scale, 0);
        assert_eq!(value.as_decimal("importe").unwrap(), Decimal::from(-5));
    }
}

impl WideQuantity {
    pub fn zero() -> Self {
        Self {
            digits: BigInt::from(0_u8),
            scale: 0,
        }
    }

    pub fn from_decimal(value: Decimal) -> Self {
        let value = value.normalize();
        Self {
            digits: BigInt::from(value.mantissa()),
            scale: value.scale() as usize,
        }
    }

    pub fn is_zero(&self) -> bool {
        self.digits == BigInt::from(0_u8)
    }

    pub fn add_assign(&mut self, other: &Self) -> Result<(), String> {
        if other.is_zero() {
            return Ok(());
        }
        if self.is_zero() {
            *self = other.clone();
            return Ok(());
        }
        let scale = self.scale.max(other.scale);
        let ten = BigInt::from(10_u8);
        self.digits *= ten.pow((scale - self.scale) as u32);
        self.digits += &other.digits * ten.pow((scale - other.scale) as u32);
        self.scale = scale;
        self.normalize();
        self.check_limit()
    }

    pub fn multiply(&self, other: &Self) -> Result<Self, String> {
        if self.is_zero() || other.is_zero() {
            return Ok(Self::zero());
        }
        let mut value = Self {
            digits: &self.digits * &other.digits,
            scale: self.scale.checked_add(other.scale).ok_or(LIMIT_ERROR)?,
        };
        value.normalize();
        value.check_limit()?;
        Ok(value)
    }

    fn check_limit(&self) -> Result<(), String> {
        if self.scale > MAX_DIGITS || self.digits.magnitude().to_str_radix(10).len() > MAX_DIGITS {
            return Err(LIMIT_ERROR.into());
        }
        Ok(())
    }

    fn normalize(&mut self) {
        if self.is_zero() {
            self.scale = 0;
            return;
        }
        if self.scale > 0 && &self.digits % BigInt::from(10_u8) == BigInt::from(0_u8) {
            let value = self.digits.to_str_radix(10);
            let trailing = value
                .bytes()
                .rev()
                .take_while(|c| *c == b'0')
                .count()
                .min(self.scale);
            self.digits =
                BigInt::from_str(&value[..value.len() - trailing]).expect("entero válido");
            self.scale -= trailing;
        }
    }

    pub fn as_decimal(&self, field: &str) -> Result<Decimal, String> {
        let mut value = self.digits.magnitude().to_str_radix(10);
        if self.scale >= value.len() {
            value = format!("0.{}{}", "0".repeat(self.scale - value.len()), value);
        } else if self.scale > 0 {
            value.insert(value.len() - self.scale, '.');
        }
        let whole = value.split('.').next().unwrap_or("0");
        let max = Decimal::MAX.to_string();
        if whole.len() > max.len()
            || (whole.len() == max.len() && whole > max.as_str())
            || (whole == max
                && value
                    .split_once('.')
                    .is_some_and(|(_, frac)| frac.bytes().any(|c| c != b'0')))
        {
            return Err(format!("{field}: el resultado está fuera de rango."));
        }
        if let Some(dot) = value.find('.') {
            value.truncate((dot + 29).min(value.len()));
        }
        if self.digits.sign() == num_bigint::Sign::Minus {
            value.insert(0, '-');
        }
        // Truncate toward zero so conversion cannot cross a half-cent boundary.
        loop {
            if let Ok(result) = Decimal::from_str_exact(&value) {
                return Ok(result);
            }
            if let Some(dot) = value.find('.') {
                value.pop();
                if value.len() == dot + 1 {
                    value.pop();
                }
            } else {
                return Err(format!("{field}: el resultado está fuera de rango."));
            }
        }
    }

    /// Round the exact value to cents, halfway away from zero, before conversion.
    pub fn money(&self) -> Result<String, String> {
        let ten = num_bigint::BigUint::from(10_u8);
        let mut cents = if self.scale <= 2 {
            self.digits.magnitude() * ten.pow((2 - self.scale) as u32)
        } else {
            let divisor = ten.pow((self.scale - 2) as u32);
            let mut whole = self.digits.magnitude() / &divisor;
            let remainder = self.digits.magnitude() % &divisor;
            if remainder * num_bigint::BigUint::from(2_u8) >= divisor {
                whole += 1_u8;
            }
            whole
        }
        .to_str_radix(10);
        if cents.len() < 3 {
            cents = format!("{}{}", "0".repeat(3 - cents.len()), cents);
        }
        cents.insert(cents.len() - 2, '.');
        if self.digits.sign() == num_bigint::Sign::Minus && cents != "0.00" {
            cents.insert(0, '-');
        }
        Ok(cents)
    }
}
