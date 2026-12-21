use super::Programming;
use rust_decimal::Decimal;
use std::collections::HashSet;

pub(crate) fn validate(payload: &serde_json::Value) -> Result<(), String> {
    let programming: Programming = serde_json::from_value(payload.clone())
        .map_err(|e| format!("Programación incompatible en el archivo. {e}"))?;
    programming.extra.preferences.validate()?;
    if let Some((start, finish)) = &programming.extra.horizon {
        let schedule = programming
            .schedule
            .as_ref()
            .ok_or("El intervalo requiere un cronograma.")?;
        powerchost_programming::validate_horizon(schedule, start, finish)?;
    }
    if programming.export_token.is_none()
        && programming.schedule.is_none()
        && programming.basis.items.is_empty()
        && programming.basis.workday_hours.is_empty()
        && payload.get("extra").is_some()
    {
        return Ok(());
    }
    let hours = number(&programming.basis.workday_hours)?;
    if hours.is_zero() || hours > Decimal::from(24) {
        return Err(
            "La jornada guardada de programación debe ser mayor que cero y hasta 24 horas.".into(),
        );
    }
    let mut ids = HashSet::new();
    for item in &programming.basis.items {
        if item.id.trim().is_empty() || !ids.insert(item.id.as_str()) {
            return Err("La base de programación contiene partidas vacías o duplicadas.".into());
        }
        let quantity = number(&item.quantity)?;
        let productivity = item.productivity.as_deref().map(number).transpose()?;
        if !quantity.is_zero() && !productivity.is_some_and(|p| p > Decimal::ZERO) {
            return Err("Las partidas con metrado necesitan un rendimiento positivo en su base de programación.".into());
        }
    }
    if ids.is_empty() {
        return Err("La base de programación no contiene partidas.".into());
    }
    if let Some(schedule) = &programming.schedule {
        let ids = programming
            .basis
            .items
            .iter()
            .map(|item| item.id.clone())
            .collect::<Vec<_>>();
        powerchost_programming::validate_schedule(schedule, &ids)?;
    }
    Ok(())
}

fn number(value: &str) -> Result<Decimal, String> {
    Decimal::from_str_exact(value)
        .ok()
        .filter(|n| !n.is_sign_negative())
        .ok_or_else(|| {
            "La base de programación contiene una cifra inválida o fuera de rango.".into()
        })
}

#[cfg(test)]
mod tests {
    #[test]
    fn stored_programming_numbers_must_not_be_rounded_during_validation() {
        for value in [
            "24.000000000000000000000000000001",
            "0.000000000000000000000000000001",
        ] {
            assert!(
                super::number(value).is_err(),
                "Se perdería precisión en {value}"
            );
        }
        for value in ["24", "8.000000", "0", "0.0000000000000000000000000001"] {
            assert!(super::number(value).is_ok(), "Cifra exacta válida: {value}");
        }
    }
}
