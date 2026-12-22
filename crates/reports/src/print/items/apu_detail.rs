use std::collections::HashMap;

use powerchost_domain::{
    Analysis, AnalysisTotals, Component, ComponentMode, ComponentTotals, ResourceKind,
};
use rust_decimal::Decimal;

use super::{analysis_code, Catalog, Sheet};

const GROUPS: [&str; 4] = ["Mano de Obra", "Materiales", "Equipo", "Sub partidas"];

struct Detail<'a> {
    code: String,
    name: &'a str,
    unit: &'a str,
    crew: Option<&'a str>,
    totals: &'a ComponentTotals,
}

pub(super) fn write_components(
    sheet: &mut Sheet,
    catalog: &Catalog<'_>,
    analysis: &Analysis,
    totals: &AnalysisTotals,
) -> Result<(), String> {
    let computed: HashMap<_, _> = totals
        .components
        .iter()
        .map(|c| (c.id.as_str(), c))
        .collect();
    let mut groups = std::array::from_fn::<_, 4, _>(|_| Vec::new());
    for component in &analysis.components {
        let value = *computed
            .get(component.id.as_str())
            .ok_or_else(|| format!("Falta calcular un aporte de «{}».", analysis.name))?;
        let (group, detail) = component_detail(catalog, component, value)?;
        groups[group].push(detail);
    }
    let last_group = groups.iter().rposition(|items| !items.is_empty());
    for (index, (label, entries)) in GROUPS.into_iter().zip(groups).enumerate() {
        if entries.is_empty() {
            continue;
        }
        sheet.row(15).text('C', label);
        let mut total = Decimal::ZERO;
        for (position, entry) in entries.iter().enumerate() {
            let last = position + 1 == entries.len();
            let row = sheet.row(if last { 18 } else { 16 });
            row.text('B', &entry.code)
                .wrap('B', 13)
                .text('C', entry.name)
                .span('C', 'D', 57)
                .text('E', entry.unit)
                .wrap('E', 9)
                .number('G', &entry.totals.quantity)
                .number('H', &entry.totals.unit_price)
                .number('J', &entry.totals.partial);
            if let Some(crew) = entry.crew {
                row.number('F', crew);
            }
            let partial = Decimal::from_str_exact(&entry.totals.partial)
                .map_err(|_| format!("Parcial inválido del insumo «{}».", entry.name))?;
            total = total
                .checked_add(partial)
                .ok_or_else(|| format!("El subtotal de «{label}» supera el rango admitido."))?;
        }
        let model = if last_group == Some(index) { 30 } else { 19 };
        sheet.row(model).number('J', total);
    }
    Ok(())
}

fn component_detail<'a>(
    catalog: &Catalog<'a>,
    component: &'a Component,
    totals: &'a ComponentTotals,
) -> Result<(usize, Detail<'a>), String> {
    if let Some(id) = component.sub_analysis_id.as_deref() {
        let sub = catalog
            .analyses
            .get(id)
            .ok_or("Falta el análisis de una subpartida.")?;
        let code = format!("SP {}", analysis_code(sub));
        return Ok((
            3,
            Detail {
                code: code.trim_end().into(),
                name: &sub.name,
                unit: &sub.unit,
                crew: None,
                totals,
            },
        ));
    }
    let resource = catalog
        .resources
        .get(component.resource_id.as_str())
        .ok_or("Falta un insumo del análisis.")?;
    let group = match resource.kind {
        ResourceKind::Labor => 0,
        ResourceKind::Material => 1,
        ResourceKind::Equipment => 2,
    };
    let code = match resource.unified_index.as_deref() {
        Some(iu) if !resource.code.starts_with(&format!("{iu} ")) => {
            format!("{iu} {}", resource.code)
        }
        _ => resource.code.clone(),
    };
    Ok((
        group,
        Detail {
            code,
            name: &resource.name,
            unit: if component.mode == ComponentMode::PercentLabor {
                "%MO"
            } else {
                &resource.unit
            },
            crew: (component.mode == ComponentMode::Crew).then_some(component.factor.as_str()),
            totals,
        },
    ))
}
