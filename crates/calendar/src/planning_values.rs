use rust_decimal::{Decimal, RoundingStrategy};

use crate::{
    amounts::{cents, money},
    PlanningReport, PlanningRow,
};

const PHYSICAL_PLACES: u32 = 12;
const RANGE: &str = "La cantidad del calendario excede el rango admitido.";

#[derive(Clone, Copy)]
pub(crate) enum AmountScale {
    Money,
    Physical,
}

impl AmountScale {
    pub(crate) fn format(self, value: u128) -> String {
        match self {
            Self::Money => money(value),
            Self::Physical => {
                let base = 10u128.pow(PHYSICAL_PLACES);
                let numeric = format!("{}.{:012}", value / base, value % base);
                numeric.trim_end_matches('0').trim_end_matches('.').into()
            }
        }
    }
}

pub(crate) fn decimal(value: &str) -> Result<Decimal, String> {
    Decimal::from_str_exact(value)
        .map_err(|_| format!("Cantidad de programación inválida: {value}."))
}

pub(crate) fn physical(value: Decimal) -> Result<u128, String> {
    let rounded =
        value.round_dp_with_strategy(PHYSICAL_PLACES, RoundingStrategy::MidpointAwayFromZero);
    u128::try_from(rounded.mantissa())
        .ok()
        .and_then(|value| value.checked_mul(10u128.pow(PHYSICAL_PLACES - rounded.scale())))
        .ok_or_else(|| RANGE.into())
}

pub(crate) fn multiply(left: Decimal, right: Decimal) -> Result<Decimal, String> {
    left.checked_mul(right).ok_or_else(|| RANGE.into())
}

pub(crate) fn total(values: &[u128]) -> Result<u128, String> {
    values.iter().try_fold(0u128, |sum, value| {
        sum.checked_add(*value)
            .ok_or_else(|| "El total del calendario excede el rango admitido.".into())
    })
}

pub(crate) fn make_row<'a>(
    kind: &str,
    depth: usize,
    prefix: impl IntoIterator<Item = &'a str>,
    values: &[u128],
    scale: AmountScale,
) -> Result<PlanningRow, String> {
    let mut cells = prefix.into_iter().map(str::to_string).collect::<Vec<_>>();
    cells.extend(values.iter().map(|&value| scale.format(value)));
    cells.push(scale.format(total(values)?));
    Ok(PlanningRow {
        kind: kind.into(),
        depth,
        cells,
        ..Default::default()
    })
}

pub(crate) fn cumulative_series(
    values: &[u128],
    scale: AmountScale,
) -> Result<(Vec<String>, Vec<String>), String> {
    let denominator = total(values)?;
    let mut current = 0;
    let mut cumulative = Vec::with_capacity(values.len());
    let mut percent = Vec::with_capacity(values.len());
    for value in values {
        current += *value;
        cumulative.push(scale.format(current));
        if denominator > 0 {
            let numerator = current
                .checked_mul(10_000)
                .ok_or("El porcentaje excede el rango admitido.")?;
            let result = numerator / denominator
                + u128::from(numerator % denominator >= denominator.div_ceil(2));
            percent.push(money(result));
        }
    }
    Ok((cumulative, percent))
}

pub(crate) fn append_summary(
    report: &mut PlanningReport,
    label: &str,
    total: String,
    values: Vec<String>,
) {
    let mut cells = vec![String::new(); report.columns.len() - report.periods.len() - 1];
    cells[1] = label.into();
    cells.extend(values);
    cells.push(total);
    report.rows.push(PlanningRow {
        kind: "summary".into(),
        depth: 0,
        cells,
        ..Default::default()
    });
}

pub(crate) fn append_progress(report: &mut PlanningReport) -> Result<(), String> {
    let (by_period, accumulated, total) = if report.percent.is_empty() {
        let blank = vec![String::new(); report.periods.len()];
        (blank.clone(), blank, String::new())
    } else {
        let mut previous = 0;
        let mut changes = Vec::with_capacity(report.percent.len());
        for amount in &report.percent {
            let current = cents(amount)?;
            let change = current
                .checked_sub(previous)
                .ok_or("El avance acumulado debe ser creciente.")?;
            changes.push(money(change));
            previous = current;
        }
        (changes, report.percent.clone(), money(previous))
    };
    append_summary(report, "Avance del período (%)", total.clone(), by_period);
    append_summary(report, "Avance acumulado (%)", total, accumulated);
    Ok(())
}
