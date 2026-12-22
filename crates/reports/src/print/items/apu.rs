use std::collections::{HashMap, HashSet};

use powerchost_domain::{Analysis, AnalysisTotals, Node, Resource};
use rust_decimal::Decimal;

use super::layout::ordered_nodes;
use super::{Context, Sheet};

#[path = "apu_detail.rs"]
mod detail;

struct Catalog<'a> {
    analyses: HashMap<&'a str, &'a Analysis>,
    totals: HashMap<&'a str, &'a AnalysisTotals>,
    resources: HashMap<&'a str, &'a Resource>,
}

pub(super) fn fill(sheet: &mut Sheet, ctx: &Context<'_>, nodes: &[Node]) -> Result<(), String> {
    let catalog = Catalog {
        analyses: ctx
            .budget
            .analyses
            .iter()
            .map(|a| (a.id.as_str(), a))
            .collect(),
        totals: ctx
            .totals
            .analyses
            .iter()
            .map(|a| (a.id.as_str(), a))
            .collect(),
        resources: ctx
            .resources
            .iter()
            .map(|resource| (resource.id.as_str(), resource))
            .collect(),
    };
    sheet.row(10);
    sheet.row(11);
    sheet.row(12);
    let mut between = false;
    for (node, _) in ordered_nodes(nodes) {
        let Some(id) = node.analysis_id.as_deref() else {
            continue;
        };
        if between {
            sheet.row(33);
        }
        between = true;
        write_tree(sheet, &catalog, node, id)?;
    }
    Ok(())
}

fn write_tree(
    sheet: &mut Sheet,
    catalog: &Catalog<'_>,
    node: &Node,
    id: &str,
) -> Result<(), String> {
    let mut pending = vec![id];
    let mut seen = HashSet::from([id]);
    let mut is_root = true;
    while let Some(id) = pending.pop() {
        let analysis = catalog
            .analyses
            .get(id)
            .ok_or_else(|| format!("Falta el análisis de la partida «{}».", node.code))?;
        let totals = catalog
            .totals
            .get(id)
            .ok_or_else(|| format!("Falta el cálculo del análisis «{}».", analysis.name))?;
        write_heading(sheet, analysis, is_root.then_some(node))?;
        detail::write_components(sheet, catalog, analysis, totals)?;
        sheet
            .row(if is_root { 31 } else { 79 })
            .text('I', format!("Costo Unitario por {}  :", analysis.unit))
            .number('J', &totals.unit_price);

        let mut children = Vec::new();
        for child in analysis
            .components
            .iter()
            .filter_map(|c| c.sub_analysis_id.as_deref())
        {
            if seen.insert(child) {
                children.push(child);
            }
        }
        pending.extend(children.into_iter().rev());
        sheet.row(match (is_root, pending.is_empty()) {
            (true, true) => 32,
            (_, false) => 60,
            (false, true) => 80,
        });
        if !pending.is_empty() {
            sheet.row(33);
        }
        is_root = false;
    }
    Ok(())
}

fn analysis_code(analysis: &Analysis) -> String {
    if !analysis.own_code.trim().is_empty() {
        analysis.own_code.clone()
    } else {
        analysis.code.map_or(String::new(), |code| code.to_string())
    }
}

fn write_heading(
    sheet: &mut Sheet,
    analysis: &Analysis,
    node: Option<&Node>,
) -> Result<(), String> {
    let productivity = Decimal::from_str_exact(&analysis.productivity)
        .map_err(|_| format!("Rendimiento inválido en «{}».", analysis.name))?;
    let performance = if productivity.is_zero() {
        format!("-   {}/DIA", analysis.unit)
    } else {
        format!("{:.4}  {}/DIA", productivity.round_dp(4), analysis.unit)
    };
    let row = sheet.row(if node.is_some() { 13 } else { 62 });
    let name = if let Some(node) = node {
        row.text('A', "Partida")
            .text('B', &node.code)
            .span('B', 'C', 22);
        &node.name
    } else {
        let label = format!("Sub Partida   {}", analysis_code(analysis));
        row.text('B', label.trim_end()).span('B', 'C', 22);
        &analysis.name
    };
    row.text('D', name)
        .span('D', 'G', 67)
        .text('H', "Rend:    ")
        .text('J', performance)
        .wrap('J', 18);
    sheet
        .row(14)
        .text('B', "Código")
        .text('C', "Descripción Insumo")
        .text('E', "Unidad")
        .text('F', "Cuadrilla")
        .text('G', "Cantidad")
        .text('H', "Precio")
        .text('J', "Parcial");
    Ok(())
}
