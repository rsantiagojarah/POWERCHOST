mod common;

use powerchost_domain::{classic_footer_lines, resolved_footer, FooterScope};

#[test]
fn a_legacy_footer_synthesizes_the_six_classic_lines() {
    let (budget, _) = common::reference_budget();
    let footer = resolved_footer(&budget);
    let lines = if footer.lines.is_empty() {
        classic_footer_lines(&footer, budget.direct_administration)
    } else {
        footer.lines.clone()
    };

    assert_eq!(footer.scope, FooterScope::Shared);
    assert_eq!(
        lines
            .iter()
            .map(|line| line.variable.as_str())
            .collect::<Vec<_>>(),
        ["CD", "GG", "UT", "ST", "IGV", "PT"]
    );
    assert_eq!(lines[1].formula, "CD*%/100");
    assert_eq!(lines[1].percent, "10");
    assert_eq!(lines[2].percent, "7");
    assert_eq!(lines[4].percent, "18");
    assert_eq!(lines[5].formula, "ST+IGV");
}

#[test]
fn stored_lines_are_kept_instead_of_the_classic_synthesis() {
    let (mut budget, _) = common::reference_budget();
    budget.footer.lines = classic_footer_lines(&budget.footer, false);
    budget.footer.lines[0].description = "Costo directo propio".into();

    let footer = resolved_footer(&budget);
    assert_eq!(footer.lines[0].description, "Costo directo propio");
}
