use crate::{Budget, Footer, FooterLine, FooterLineKind, FooterScope, SubFooter};

pub fn resolved_footer(budget: &Budget) -> Footer {
    let mut footer = budget.footer.clone();
    if footer.lines.is_empty() {
        footer.lines = classic_footer_lines(&footer, budget.direct_administration);
    }
    footer
}

pub fn classic_footer_lines(footer: &Footer, direct_administration: bool) -> Vec<FooterLine> {
    let tax_formula = if direct_administration {
        "0".into()
    } else {
        "ST*%/100".into()
    };
    vec![
        line("CD", "Costo directo", "CD", "", "", true),
        line(
            "GG",
            "Gastos generales",
            "GG",
            &footer.overhead_percent,
            "CD*%/100",
            false,
        ),
        line(
            "UT",
            "Utilidad",
            "UT",
            &footer.profit_percent,
            "CD*%/100",
            false,
        ),
        line("ST", "Subtotal", "ST", "", "CD+GG+UT", true),
        FooterLine {
            formula: tax_formula,
            ..line(
                "IGV",
                "IGV",
                "IGV",
                &footer.tax_percent,
                "ST*%/100",
                false,
            )
        },
        line("PT", "Presupuesto total", "PT", "", "ST+IGV", true),
    ]
}

pub fn apply_footer_scope(footer: &mut Footer, scope: FooterScope, sub_budget_ids: &[String]) {
    if footer.lines.is_empty() {
        footer.lines = classic_footer_lines(footer, false);
    }
    match scope {
        FooterScope::Shared => {
            footer.sub_footers = sub_budget_ids
                .iter()
                .map(|id| SubFooter {
                    sub_budget_id: id.clone(),
                    lines: footer.lines.clone(),
                })
                .collect();
            footer.scope = FooterScope::Shared;
        }
        FooterScope::PerSubBudget => {
            if footer.scope == FooterScope::Shared || footer.sub_footers.is_empty() {
                footer.sub_footers = sub_budget_ids
                    .iter()
                    .map(|id| SubFooter {
                        sub_budget_id: id.clone(),
                        lines: footer.lines.clone(),
                    })
                    .collect();
            }
            footer.scope = FooterScope::PerSubBudget;
        }
        FooterScope::SummaryOnly => {
            footer.scope = FooterScope::SummaryOnly;
        }
    }
}

pub fn prepare_polynomial_footer(budget: &mut Budget, include_overhead_profit: bool) {
    let mut footer = resolved_footer(budget);
    for line in &mut footer.lines {
        let ignore = line.ignore_in_polynomial
            || (!include_overhead_profit
                && (line.variable.eq_ignore_ascii_case("GG")
                    || line.variable.eq_ignore_ascii_case("UT")))
            || (!budget.direct_administration && line.variable.eq_ignore_ascii_case("IGV"));
        if ignore
            && matches!(
                line.kind,
                FooterLineKind::Calculation | FooterLineKind::Breakdown
            )
        {
            // En la copia polinómica, la variable sigue disponible para otras líneas.
            line.kind = FooterLineKind::Calculation;
            line.breakdown = None;
            line.formula = "0".into();
            line.percent.clear();
        }
    }
    budget.footer = footer;
}

pub fn active_lines<'a>(footer: &'a Footer, sub_budget_id: Option<&str>) -> &'a [FooterLine] {
    match (footer.scope, sub_budget_id) {
        (FooterScope::SummaryOnly, Some(_)) => footer
            .lines
            .iter()
            .find(|line| line.variable.eq_ignore_ascii_case("CD"))
            .map(std::slice::from_ref)
            .unwrap_or(&[]),
        (FooterScope::PerSubBudget, Some(id)) => footer
            .sub_footers
            .iter()
            .find(|item| item.sub_budget_id == id)
            .map(|item| item.lines.as_slice())
            .unwrap_or(footer.lines.as_slice()),
        _ => footer.lines.as_slice(),
    }
}

fn line(
    id: &str,
    description: &str,
    variable: &str,
    percent: &str,
    formula: &str,
    bold: bool,
) -> FooterLine {
    FooterLine {
        id: id.into(),
        kind: FooterLineKind::Calculation,
        description: description.into(),
        variable: variable.into(),
        percent: percent.into(),
        formula: formula.into(),
        bold,
        indent: 0,
        ignore_in_polynomial: false,
        breakdown: None,
    }
}
