use std::collections::HashSet;

use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};

use crate::{decimal::positive, hierarchy::index_by_id, TitleCatalog, Workspace};

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct ProjectCatalogs {
    pub clients: Vec<Client>,
    pub locations: Vec<ProjectLocation>,
    pub locations_seeded: bool,
    pub currencies: Vec<ProjectCurrency>,
    pub titles: TitleCatalog,
    pub unified_indices: Vec<UnifiedIndex>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct UnifiedIndex {
    pub code: String,
    pub name: String,
    pub source: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Client {
    pub id: String,
    pub code: String,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProjectLocation {
    pub id: String,
    pub code: String,
    pub district: String,
    pub province: String,
    pub department: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProjectCurrency {
    pub code: String,
    pub symbol: String,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct ProjectSettings {
    pub client_id: Option<String>,
    pub location_id: Option<String>,
    pub locality: String,
    pub cost_date: Option<String>,
    pub default_currency: String,
    pub default_workday_hours: String,
    pub analysis_group: String,
    pub letterhead_left: String,
    pub letterhead_right: String,
    pub direct_administration: bool,
    pub consecutive_items: bool,
}

impl Default for ProjectSettings {
    fn default() -> Self {
        Self {
            client_id: None,
            location_id: None,
            locality: String::new(),
            cost_date: None,
            default_currency: "PEN".into(),
            default_workday_hours: "8".into(),
            analysis_group: String::new(),
            letterhead_left: String::new(),
            letterhead_right: String::new(),
            direct_administration: false,
            consecutive_items: true,
        }
    }
}

pub(crate) fn validate(workspace: &Workspace) -> Result<(), String> {
    crate::validate_title_catalog(&workspace.catalogs.titles)?;
    let clients = index_by_id(&workspace.catalogs.clients, |entry| &entry.id, "Clientes")?;
    let locations = index_by_id(
        &workspace.catalogs.locations,
        |entry| &entry.id,
        "Ubicaciones",
    )?;
    validate_codes(
        workspace
            .catalogs
            .clients
            .iter()
            .map(|entry| entry.code.as_str()),
        "Clientes",
    )?;
    validate_codes(
        workspace
            .catalogs
            .locations
            .iter()
            .map(|entry| entry.code.as_str()),
        "Ubicaciones",
    )?;
    validate_codes(
        workspace
            .catalogs
            .currencies
            .iter()
            .map(|entry| entry.code.as_str()),
        "Monedas",
    )?;
    validate_codes(
        workspace
            .catalogs
            .unified_indices
            .iter()
            .map(|entry| entry.code.as_str()),
        "Índices unificados",
    )?;
    for index in &workspace.catalogs.unified_indices {
        if index.name.trim().is_empty() || !matches!(index.source.as_str(), "inei-2026" | "custom")
        {
            return Err(format!(
                "Índice unificado «{}»: completa nombre y origen.",
                index.code
            ));
        }
    }
    for currency in &workspace.catalogs.currencies {
        if currency.symbol.trim().is_empty() || currency.name.trim().is_empty() {
            return Err(format!(
                "Moneda «{}»: completa símbolo y descripción.",
                currency.code
            ));
        }
    }
    for client in &workspace.catalogs.clients {
        if client.name.trim().is_empty() {
            return Err(format!("Cliente «{}»: falta el nombre.", client.code));
        }
    }
    for location in &workspace.catalogs.locations {
        if [&location.district, &location.province, &location.department]
            .iter()
            .any(|name| name.trim().is_empty())
        {
            return Err(format!(
                "Ubicación «{}»: completa distrito, provincia y departamento.",
                location.code
            ));
        }
    }
    for project in &workspace.projects {
        let Some(settings) = &project.settings else {
            continue;
        };
        for (reference, catalog, noun) in [
            (settings.client_id.as_deref(), &clients, "cliente"),
            (settings.location_id.as_deref(), &locations, "ubicación"),
        ] {
            if let Some(id) = reference.filter(|id| !catalog.contains_key(*id)) {
                return Err(format!(
                    "Obra «{}»: el registro de {noun} «{id}» debe existir en el catálogo.",
                    project.name
                ));
            }
        }
        if project.name.trim().is_empty() {
            return Err("Completa el nombre de la obra.".into());
        }
        if settings
            .cost_date
            .as_deref()
            .is_some_and(|date| !valid_cost_date(date))
        {
            return Err("La fecha de costos debe ser un día válido en formato AAAA-MM-DD.".into());
        }
        if settings.default_currency.trim().is_empty() {
            return Err("Selecciona la moneda de la obra.".into());
        }
        if positive(&settings.default_workday_hours, "Jornada de la obra")? > Decimal::from(24) {
            return Err("Jornada de la obra: se admiten hasta 24 horas.".into());
        }
    }
    Ok(())
}

fn validate_codes<'a>(codes: impl Iterator<Item = &'a str>, label: &str) -> Result<(), String> {
    let mut seen = HashSet::new();
    for code in codes {
        if code.trim().is_empty() {
            return Err(format!("{label}: falta un código."));
        }
        if !seen.insert(code.trim().to_uppercase()) {
            return Err(format!("{label}: el código «{code}» está duplicado."));
        }
    }
    Ok(())
}

fn valid_cost_date(date: &str) -> bool {
    let mut parts = date.split('-');
    let (Some(year), Some(month), Some(day), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return false;
    };
    if [(year, 4), (month, 2), (day, 2)]
        .into_iter()
        .any(|(part, length)| {
            part.len() != length || !part.bytes().all(|byte| byte.is_ascii_digit())
        })
    {
        return false;
    }
    let (Ok(year), Ok(month), Ok(day)) =
        (year.parse::<u16>(), month.parse::<u8>(), day.parse::<u8>())
    else {
        return false;
    };
    let limit = match month {
        4 | 6 | 9 | 11 => 30,
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        1..=12 => 31,
        _ => return false,
    };
    year > 0 && (1..=limit).contains(&day)
}
