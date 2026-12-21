use std::collections::{HashMap, HashSet};

use powerchost_domain::{Footer, Workspace};
use serde::{de::DeserializeOwned, Serialize};
use serde_json::Value;
use uuid::Uuid;

use super::ProjectArchive;

pub(super) fn footer_resources(footer: &Footer) -> impl Iterator<Item = &String> {
    footer
        .lines
        .iter()
        .chain(footer.sub_footers.iter().flat_map(|sub| &sub.lines))
        .filter_map(|line| line.breakdown.as_ref())
        .flat_map(|detail| &detail.rows)
        .filter_map(|row| row.resource_id.as_ref())
}

pub(super) fn prepare(
    previous: &Workspace,
    archive: &ProjectArchive,
    folder: Option<&str>,
) -> Result<(Workspace, HashMap<String, String>), String> {
    let mut data = previous.clone();
    let available_origins: HashSet<_> = previous
        .projects
        .iter()
        .flat_map(|project| {
            project.budgets.iter().flat_map(move |budget| {
                budget
                    .analyses
                    .iter()
                    .map(move |analysis| (project.id.as_str(), analysis.id.as_str()))
            })
        })
        .collect();
    let resources = merge(&mut data.resources, &archive.resources, "insumo")?;
    let clients = merge(
        &mut data.catalogs.clients,
        &archive.catalogs.clients,
        "cliente",
    )?;
    let locations = merge(
        &mut data.catalogs.locations,
        &archive.catalogs.locations,
        "ubicación",
    )?;
    for index in &archive.catalogs.unified_indices {
        if let Some(existing) = data
            .catalogs
            .unified_indices
            .iter()
            .find(|item| item.code == index.code)
        {
            if existing != index {
                return Err(format!(
                    "El índice unificado {} tiene datos diferentes en esta base.",
                    index.code
                ));
            }
        } else {
            data.catalogs.unified_indices.push(index.clone());
        }
    }
    for currency in &archive.catalogs.currencies {
        if let Some(existing) = data
            .catalogs
            .currencies
            .iter()
            .find(|c| key(&c.code) == key(&currency.code))
        {
            if existing != currency {
                return Err(format!(
                    "La moneda {} tiene datos diferentes en esta base.",
                    currency.code
                ));
            }
        } else {
            if data
                .catalogs
                .currencies
                .iter()
                .any(|c| key(&c.symbol) == key(&currency.symbol))
            {
                return Err(format!(
                    "El símbolo de la moneda {} ya está en uso.",
                    currency.code
                ));
            }
            data.catalogs.currencies.push(currency.clone());
        }
    }
    let mut project = archive.project.clone();
    project.id = Uuid::new_v4().to_string();
    project.group_number = None;
    project.folder_id = folder.map(str::to_owned);
    let original_name = project.name.clone();
    let mut suffix = 1;
    while data
        .projects
        .iter()
        .any(|p| key(&p.name) == key(&project.name))
    {
        project.name = if suffix == 1 {
            format!("{original_name} (importada)")
        } else {
            format!("{original_name} (importada {suffix})")
        };
        suffix += 1;
    }
    if let Some(settings) = &mut project.settings {
        settings.client_id = settings.client_id.as_ref().map(|id| clients[id].clone());
        settings.location_id = settings
            .location_id
            .as_ref()
            .map(|id| locations[id].clone());
    }
    let mut budget_ids = HashMap::new();
    for budget in &mut project.budgets {
        let id = Uuid::new_v4().to_string();
        budget_ids.insert(budget.id.clone(), id.clone());
        budget.id = id;
        for price in &mut budget.prices {
            price.resource_id = resources[&price.resource_id].clone();
        }
        let footer = &mut budget.footer;
        for row in footer
            .lines
            .iter_mut()
            .chain(footer.sub_footers.iter_mut().flat_map(|sub| &mut sub.lines))
            .filter_map(|line| line.breakdown.as_mut())
            .flat_map(|detail| &mut detail.rows)
        {
            if let Some(id) = &mut row.resource_id {
                // Un vínculo incompleto de un archivo antiguo nunca debe tomar un precio local por coincidencia de ID.
                *id = resources
                    .get(id)
                    .cloned()
                    .unwrap_or_else(|| Uuid::new_v4().to_string());
            }
        }
        for analysis in &mut budget.analyses {
            analysis.code = None;
            analysis.origin = analysis.origin.take().and_then(|mut origin| {
                if origin.project_id == archive.project.id {
                    origin.project_id = project.id.clone();
                    Some(origin)
                } else if available_origins
                    .contains(&(origin.project_id.as_str(), origin.analysis_id.as_str()))
                {
                    Some(origin)
                } else {
                    None
                }
            });
            for component in &mut analysis.components {
                if component.sub_analysis_id.is_none() {
                    component.resource_id = resources[&component.resource_id].clone();
                }
            }
        }
    }
    data.projects.push(project);
    Ok((data, budget_ids))
}

// Catalog records have an identity and a user-facing code. Reuse only exact descriptors;
// a matching code must never overwrite the destination's data, including closed budgets.
fn merge<T: Serialize + DeserializeOwned + Clone>(
    target: &mut Vec<T>,
    source: &[T],
    label: &str,
) -> Result<HashMap<String, String>, String> {
    let mut by_code = HashMap::new();
    let mut ambiguous = std::collections::HashSet::new();
    for entry in target.iter() {
        let value = serde_json::to_value(entry).map_err(|e| e.to_string())?;
        let code = key(value["code"].as_str().unwrap_or_default());
        if by_code.insert(code.clone(), value).is_some() {
            ambiguous.insert(code);
        }
    }
    let mut seen = std::collections::HashSet::new();
    let mut ids = HashMap::new();
    for entry in source {
        let mut value = serde_json::to_value(entry).map_err(|e| e.to_string())?;
        let source_id = value["id"].as_str().unwrap_or_default().to_owned();
        let code = key(value["code"].as_str().unwrap_or_default());
        if code.is_empty() || !seen.insert(code.clone()) || ambiguous.contains(&code) {
            return Err(format!("Código de {label} vacío o duplicado: {code}."));
        }
        if let Some(existing) = by_code.get(&code) {
            value["id"] = existing["id"].clone();
            if &value != existing {
                return Err(format!(
                    "El {label} {code} tiene datos diferentes en esta base."
                ));
            }
        } else {
            value["id"] = Value::String(Uuid::new_v4().to_string());
            target.push(serde_json::from_value(value.clone()).map_err(|e| e.to_string())?);
            by_code.insert(code, value.clone());
        }
        ids.insert(source_id, value["id"].as_str().unwrap().to_owned());
    }
    Ok(ids)
}

fn key(value: &str) -> String {
    value.trim().to_uppercase()
}
