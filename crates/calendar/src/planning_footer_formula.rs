use std::collections::HashMap;

use powerchost_domain::{FooterLine, FooterLineKind};
use rust_decimal::Decimal;

use crate::amounts::{allocate, cents, money};

type Series = Vec<i128>;
type Variables = HashMap<String, Series>;
const RANGE: &str = "Una fórmula del pie excede el rango numérico del calendario.";

pub(crate) fn series_by_line<'a>(
    lines: Vec<(&'a FooterLine, i128)>,
    direct: &[u128],
    weights: &[u128],
) -> Result<HashMap<&'a str, Series>, String> {
    let direct = direct
        .iter()
        .map(|&amount| i128::try_from(amount).map_err(|_| RANGE.into()))
        .collect::<Result<Series, String>>()?;
    let mut variables = HashMap::from([("CD".into(), direct)]);
    let mut resolved = HashMap::new();
    let mut pending = lines
        .into_iter()
        .map(|(line, amount)| (line, amount, Formula::parse(line)))
        .collect::<Vec<_>>();
    while !pending.is_empty() {
        let count = pending.len();
        let mut next = Vec::new();
        for (line, amount, formula) in pending {
            let variable = line.variable.to_ascii_uppercase();
            let values = if variable == "CD" {
                variables.get("CD").cloned()
            } else {
                formula.distribute(amount, &variables, weights)?
            };
            let Some(mut values) = values else {
                next.push((line, amount, formula));
                continue;
            };
            if sum_signed(&values)? != amount {
                if variable == "CD" {
                    return Err("El costo directo del pie no concilia con las partidas.".into());
                }
                values = split_signed(amount, weights)?;
            }
            if !variable.is_empty() {
                variables.insert(variable, values.clone());
            }
            resolved.insert(line.id.as_str(), values);
        }
        if next.len() == count {
            for (line, amount, _) in next {
                resolved.insert(line.id.as_str(), split_signed(amount, weights)?);
            }
            break;
        }
        pending = next;
    }
    Ok(resolved)
}

enum Formula {
    Add(Vec<(bool, Term)>),
    Proportional(String),
    Other,
}

enum Term {
    Variable(String),
    Amount(i128),
}

impl Formula {
    fn parse(line: &FooterLine) -> Self {
        if line.kind != FooterLineKind::Calculation {
            return Self::Other;
        }
        let normalized = line
            .formula
            .chars()
            .filter(|c| !c.is_ascii_whitespace())
            .collect::<String>()
            .to_ascii_uppercase();
        if let Some(base) = percentage_base(&normalized) {
            return Self::Proportional(base.into());
        }
        let (text, mut subtract) = if let Some(rest) = normalized.strip_prefix('-') {
            (rest, true)
        } else {
            (normalized.strip_prefix('+').unwrap_or(&normalized), false)
        };
        let mut start = 0;
        let mut terms = Vec::new();
        for (end, operator) in text.match_indices(['+', '-']).chain([(text.len(), "")]) {
            let token = &text[start..end];
            let term = if is_variable(token) {
                Term::Variable(token.into())
            } else if let Ok(amount) = signed(token) {
                Term::Amount(amount)
            } else {
                return Self::Other;
            };
            terms.push((subtract, term));
            subtract = operator == "-";
            start = end + 1;
        }
        Self::Add(terms)
    }

    fn distribute(
        &self,
        amount: i128,
        variables: &Variables,
        weights: &[u128],
    ) -> Result<Option<Series>, String> {
        if amount == 0 && weights.iter().all(|&value| value == 0) {
            return Ok(Some(vec![0; weights.len()]));
        }
        let amounts = match self {
            Self::Other => split_signed(amount, weights)?,
            Self::Proportional(base) => {
                let Some(values) = variables.get(base) else {
                    return Ok(None);
                };
                let specific = values
                    .iter()
                    .map(|&value| u128::try_from(value))
                    .collect::<Result<Vec<_>, _>>();
                match specific {
                    Ok(values) if values.iter().any(|&value| value > 0) => {
                        split_signed(amount, &values)?
                    }
                    _ => split_signed(amount, weights)?,
                }
            }
            Self::Add(terms) => {
                let mut sums = vec![0i128; weights.len()];
                for (subtract, term) in terms {
                    let constant;
                    let values = match term {
                        Term::Variable(name) => {
                            let Some(values) = variables.get(name) else {
                                return Ok(None);
                            };
                            values
                        }
                        Term::Amount(amount) => {
                            constant = split_signed(*amount, weights)?;
                            &constant
                        }
                    };
                    for (sum, &value) in sums.iter_mut().zip(values) {
                        *sum = if *subtract {
                            sum.checked_sub(value)
                        } else {
                            sum.checked_add(value)
                        }
                        .ok_or(RANGE)?;
                    }
                }
                sums
            }
        };
        Ok(Some(amounts))
    }
}

fn percentage_base(formula: &str) -> Option<&str> {
    let (base, ratio) = formula.split_once('*')?;
    let (factor, denominator) = ratio.split_once('/').unwrap_or((ratio, "1"));
    let numeric = |text: &str| Decimal::from_str_exact(text).is_ok();
    (is_variable(base) && (factor == "%" || numeric(factor)) && numeric(denominator))
        .then_some(base)
}

fn is_variable(input: &str) -> bool {
    input
        .as_bytes()
        .first()
        .is_some_and(u8::is_ascii_alphabetic)
        && input.bytes().all(|c| c.is_ascii_alphanumeric())
}

pub(crate) fn signed(amount: &str) -> Result<i128, String> {
    let (raw, negative) = amount
        .strip_prefix('-')
        .map_or((amount, false), |raw| (raw, true));
    let value = i128::try_from(cents(raw)?).map_err(|_| RANGE)?;
    Ok(if negative { -value } else { value })
}

pub(crate) fn format_signed(amount: i128) -> String {
    let value = money(amount.unsigned_abs());
    if amount < 0 {
        format!("-{value}")
    } else {
        value
    }
}

fn split_signed(amount: i128, weights: &[u128]) -> Result<Series, String> {
    allocate(amount.unsigned_abs(), weights)?
        .into_iter()
        .map(|value| {
            let value = i128::try_from(value).map_err(|_| RANGE)?;
            Ok(if amount < 0 { -value } else { value })
        })
        .collect()
}

fn sum_signed(values: &[i128]) -> Result<i128, String> {
    values.iter().try_fold(0i128, |sum, &value| {
        sum.checked_add(value).ok_or_else(|| RANGE.into())
    })
}
