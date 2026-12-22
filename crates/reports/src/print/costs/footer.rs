use std::collections::HashMap;

use powerchost_domain::{
    active_lines, amount_in_words, calculate_budget, classic_footer_lines, resolved_footer,
    BudgetTotals, FooterLine, FooterLineKind, FooterScope,
};
use rust_decimal::Decimal;

use super::{decimal, money, Context, Sheet};

pub(super) struct FooterLayout {
    pub(super) first: usize,
    pub(super) words: usize,
    pub(super) label: char,
    pub(super) percent: char,
    pub(super) amount: char,
    pub(super) last: char,
    pub(super) separator: usize,
}

pub(super) fn write_footer(
    sheet: &mut Sheet,
    ctx: &Context<'_>,
    index: Option<usize>,
    layout: FooterLayout,
) -> Result<(), String> {
    let scoped;
    let totals = if let Some(index) = index {
        scoped = scoped_totals(ctx, index)?;
        &scoped
    } else {
        ctx.totals
    };
    let amounts = footer_amounts(totals);
    for line in scoped_lines(ctx, index) {
        match line.kind {
            FooterLineKind::Separator => {
                sheet.blank();
            }
            FooterLineKind::ThickSeparator => {
                sheet.row(layout.separator);
            }
            _ => {
                let amount = amounts
                    .get(line.id.as_str())
                    .ok_or_else(|| missing(&line))?;
                let label_end = char::from_u32(layout.percent as u32 - 1).unwrap_or(layout.label);
                let row = sheet.row(layout.first);
                row.text(layout.label, footer_label(&line))
                    .span(
                        layout.label,
                        label_end,
                        if layout.label == 'D' { 21 } else { 53 },
                    )
                    .number(layout.amount, amount.amount.as_str());
                if let Some(percent) =
                    footer_percent(&line, amount.amount.as_str(), &totals.direct_cost)?
                {
                    row.text(layout.percent, percent);
                }
            }
        }
    }
    sheet.row(layout.words - 1);
    sheet
        .row(layout.words)
        .text('A', "Son :")
        .text('B', words(&totals.total, &ctx.budget.currency))
        .span('B', layout.last, 86);
    Ok(())
}

pub(super) fn scoped_lines(ctx: &Context<'_>, index: Option<usize>) -> Vec<FooterLine> {
    let footer = resolved_footer(ctx.budget);
    let id = index.map(|index| ctx.budget.sub_budgets[index].id.as_str());
    let mut lines = active_lines(&footer, id).to_vec();
    if id.is_some() && footer.scope == FooterScope::SummaryOnly {
        if let Some(line) = lines.first_mut() {
            line.kind = FooterLineKind::Calculation;
            line.formula.clear();
            line.percent.clear();
            line.breakdown = None;
        } else {
            lines.extend(
                classic_footer_lines(&footer, ctx.budget.direct_administration)
                    .into_iter()
                    .take(1),
            );
        }
    }
    lines
}

pub(super) fn scoped_totals(ctx: &Context<'_>, index: usize) -> Result<BudgetTotals, String> {
    let mut scoped = ctx.budget.clone();
    scoped.footer.lines = scoped_lines(ctx, Some(index));
    scoped.footer.sub_footers.clear();
    scoped.sub_budgets = vec![ctx.budget.sub_budgets[index].clone()];
    calculate_budget(&scoped, ctx.resources)
}

pub(super) fn footer_amounts(
    totals: &BudgetTotals,
) -> HashMap<&str, &powerchost_domain::FooterLineTotals> {
    totals
        .footer_lines
        .iter()
        .map(|line| (line.id.as_str(), line))
        .collect()
}

pub(super) fn footer_label(line: &FooterLine) -> String {
    if line.variable.eq_ignore_ascii_case("ST") && line.description.eq_ignore_ascii_case("Subtotal")
    {
        return "SUB TOTAL".into();
    }
    format!(
        "{}{}",
        "  ".repeat(line.indent as usize),
        line.description.to_uppercase()
    )
}

pub(super) fn footer_percent(
    line: &FooterLine,
    amount: &str,
    direct: &str,
) -> Result<Option<String>, String> {
    if line.variable.eq_ignore_ascii_case("GG") && line.kind == FooterLineKind::Breakdown {
        let direct = decimal(direct)?;
        if direct.is_zero() {
            return Ok(None);
        }
        let ratio = decimal(amount)?
            .checked_div(direct)
            .and_then(|value| value.checked_mul(Decimal::ONE_HUNDRED))
            .ok_or("El porcentaje de gastos generales es demasiado grande.")?;
        return Ok(Some(format!("{:.2} %", money(ratio))));
    }
    Ok((!line.percent.trim().is_empty()).then(|| format!("{} %", line.percent)))
}

fn words(amount: &str, currency: &str) -> String {
    let unsigned = amount.strip_prefix('-').unwrap_or(amount);
    let words = amount_in_words(unsigned, currency);
    let words = if matches!(currency, "PEN" | "USD") {
        words
    } else {
        format!(
            "{} {currency}",
            words.trim_end_matches(" SOLES").trim_end_matches(" SOL")
        )
    };
    if unsigned != amount {
        format!("MENOS {words}")
    } else {
        words
    }
}

pub(super) fn missing(line: &FooterLine) -> String {
    format!(
        "Falta el cálculo de «{}» en el pie de presupuesto.",
        line.description
    )
}
