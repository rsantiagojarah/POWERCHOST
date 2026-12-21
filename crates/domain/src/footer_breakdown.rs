use rust_decimal::Decimal;

use crate::decimal::{add, money, multiply, parse, rounded_money, QUANTITY_SCALE};
use crate::{FooterBreakdown, FooterBreakdownKind, FooterDetailTotals};

pub(crate) struct BreakdownTotal {
    pub amount: Decimal,
    pub pending: bool,
    pub details: Vec<FooterDetailTotals>,
}

pub(crate) fn breakdown_total(
    breakdown: &FooterBreakdown,
    field: &str,
) -> Result<BreakdownTotal, String> {
    let mut amount = Decimal::ZERO;
    let mut pending = false;
    let mut details = Vec::new();
    for row in &breakdown.rows {
        if row.kind == FooterBreakdownKind::Title {
            continue;
        }
        let quantity = row_quantity(row, field)?;
        let price = if row.price.trim().is_empty() {
            None
        } else {
            Some(parse(&row.price, crate::decimal::MONEY_SCALE, field)?)
        };
        let partial = match (quantity, price) {
            (Some(q), Some(p)) => Some(rounded_money(multiply(q, p, field)?)),
            _ => None,
        };
        details.push(FooterDetailTotals {
            id: row.id.clone(),
            quantity: quantity.map(|q| q.normalize().to_string()),
            price: price.map(money),
            partial: partial.map(money),
        });
        match partial {
            Some(partial) => amount = add(amount, partial, field)?,
            None => pending = true,
        }
    }
    Ok(BreakdownTotal {
        amount,
        pending,
        details,
    })
}

pub(crate) fn row_quantity(
    row: &crate::FooterBreakdownRow,
    field: &str,
) -> Result<Option<Decimal>, String> {
    if !row.people.is_empty() && !row.time.is_empty() && !row.participation.is_empty() {
        let people = parse(&row.people, QUANTITY_SCALE, field)?;
        let time = parse(&row.time, QUANTITY_SCALE, field)?;
        let participation = parse(&row.participation, QUANTITY_SCALE, field)?;
        let product = multiply(multiply(people, time, field)?, participation, field)?;
        return Ok(Some(crate::decimal::divide(
            product,
            Decimal::ONE_HUNDRED,
            field,
        )?));
    }
    if row.quantity.trim().is_empty() {
        return Ok(None);
    }
    Ok(Some(parse(&row.quantity, QUANTITY_SCALE, field)?))
}

pub(crate) fn pending_label(pending: bool, amount: Decimal) -> String {
    if pending {
        "???".into()
    } else {
        money(amount)
    }
}
