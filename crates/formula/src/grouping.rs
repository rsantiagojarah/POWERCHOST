use std::collections::{HashMap, HashSet};

use rust_decimal::Decimal;

use crate::amounts::{add, IndexAmounts};
use crate::{IndexGroup, Monomial};

pub(crate) struct SelectedMonomial {
    pub symbol: String,
    pub indices: Vec<String>,
    pub amount: Decimal,
}

pub(crate) fn group_indices(
    raw: &IndexAmounts,
    groups: &[IndexGroup],
) -> Result<IndexAmounts, String> {
    let mut assigned = HashSet::new();
    let mut representatives = HashMap::new();
    for group in groups {
        let representative = group.representative.trim();
        if group.members.is_empty() {
            return Err(format!(
                "El agrupamiento «{representative}» requiere al menos un índice adicional."
            ));
        }
        assign_index(raw, &mut assigned, representative)?;
        for member in &group.members {
            let member = member.trim();
            assign_index(raw, &mut assigned, member)?;
            representatives.insert(member, representative);
        }
    }

    let mut grouped = IndexAmounts::new();
    for (index, amount) in raw {
        let representative = representatives
            .get(index.as_str())
            .copied()
            .unwrap_or(index);
        let value = grouped.entry(representative.into()).or_default();
        *value = add(*value, *amount)?;
    }
    Ok(grouped)
}

fn assign_index<'a>(
    raw: &IndexAmounts,
    assigned: &mut HashSet<&'a str>,
    index: &'a str,
) -> Result<(), String> {
    if !raw.contains_key(index) {
        return Err(format!(
            "El índice «{index}» no tiene incidencia en el alcance de la fórmula."
        ));
    }
    if !assigned.insert(index) {
        return Err(format!(
            "El índice «{index}» está repetido en los agrupamientos."
        ));
    }
    Ok(())
}

pub(crate) fn select_monomials(
    grouped: &IndexAmounts,
    monomials: &[Monomial],
    preview: bool,
) -> Result<Vec<SelectedMonomial>, String> {
    if monomials.is_empty() {
        return Ok(Vec::new());
    }

    let mut symbols = HashSet::new();
    let mut used = HashSet::new();
    let mut result = Vec::with_capacity(monomials.len());
    for monomial in monomials {
        let symbol = monomial.symbol.trim();
        if !preview && symbol.is_empty() {
            return Err("Indique el símbolo de cada monomio.".into());
        }
        if symbol
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || "+-*/=()×÷".contains(c))
        {
            return Err("El símbolo no admite espacios ni operadores aritméticos.".into());
        }
        if !symbol.is_empty() && !symbols.insert(symbol.to_lowercase()) {
            return Err(format!(
                "El símbolo «{symbol}» está repetido en los monomios."
            ));
        }
        if monomial.indices.is_empty() {
            return Err(format!(
                "El monomio «{symbol}» requiere al menos un índice."
            ));
        }

        let mut amount = Decimal::ZERO;
        let mut indices = Vec::with_capacity(monomial.indices.len());
        for index in &monomial.indices {
            let index = index.trim();
            let incidence = grouped.get(index).copied().ok_or_else(|| {
                format!("El monomio «{symbol}» utiliza el índice «{index}», que no tiene incidencia agrupada.")
            })?;
            if !used.insert(index) {
                return Err(format!(
                    "El índice «{index}» está repetido en los monomios."
                ));
            }
            amount = add(amount, incidence)?;
            indices.push(index.into());
        }
        result.push(SelectedMonomial {
            symbol: symbol.into(),
            indices,
            amount,
        });
    }

    if used.len() != grouped.len() {
        let missing: Vec<_> = grouped
            .keys()
            .filter(|index| !used.contains(index.as_str()))
            .cloned()
            .collect();
        return Err(format!(
            "Faltan índices por asignar a un monomio: {}.",
            missing.join(", ")
        ));
    }
    Ok(result)
}
