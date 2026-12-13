use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TitleTemplate {
    pub id: String,
    pub code: String,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct TitleCatalog {
    pub entries: Vec<TitleTemplate>,
    pub next_code: u64,
}

impl Default for TitleCatalog {
    fn default() -> Self {
        Self {
            entries: Vec::new(),
            next_code: 1,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum TitleCatalogAction {
    Create { id: String, name: String },
    Update { id: String, name: String },
    Remove { id: String },
}

pub fn validate_title_catalog(catalog: &TitleCatalog) -> Result<(), String> {
    let mut ids = HashSet::new();
    let mut codes = HashSet::new();
    let mut maximum = 0;
    for entry in &catalog.entries {
        if entry.id.trim().is_empty() || !ids.insert(&entry.id) {
            return Err("El catálogo de títulos contiene una identidad vacía o repetida.".into());
        }
        let number = entry
            .code
            .parse::<u64>()
            .map_err(|_| "El código del título no es válido.")?;
        if number == 0 || entry.code != format!("{number:05}") || !codes.insert(&entry.code) {
            return Err("El catálogo de títulos contiene un código inválido o repetido.".into());
        }
        if entry.name.trim().is_empty() {
            return Err("Completa la descripción del título.".into());
        }
        maximum = maximum.max(number);
    }
    if catalog.next_code <= maximum {
        return Err("La secuencia del catálogo de títulos no es válida.".into());
    }
    Ok(())
}

pub fn apply_title_catalog(
    catalog: &mut TitleCatalog,
    action: TitleCatalogAction,
) -> Result<Option<String>, String> {
    validate_title_catalog(catalog)?;
    match action {
        TitleCatalogAction::Create { id, name } => {
            if id.trim().is_empty() || catalog.entries.iter().any(|entry| entry.id == id) {
                return Err("La identidad del título está vacía o ya existe.".into());
            }
            let name = description(&name)?;
            let next = catalog
                .next_code
                .checked_add(1)
                .ok_or("No quedan códigos de títulos disponibles.")?;
            catalog.entries.push(TitleTemplate {
                id: id.clone(),
                code: format!("{:05}", catalog.next_code),
                name,
            });
            catalog.next_code = next;
            Ok(Some(id))
        }
        TitleCatalogAction::Update { id, name } => {
            let name = description(&name)?;
            let entry = catalog
                .entries
                .iter_mut()
                .find(|entry| entry.id == id)
                .ok_or("El título ya no existe en el catálogo.")?;
            entry.name = name;
            Ok(Some(id))
        }
        TitleCatalogAction::Remove { id } => {
            let index = catalog
                .entries
                .iter()
                .position(|entry| entry.id == id)
                .ok_or("El título ya no existe en el catálogo.")?;
            catalog.entries.remove(index);
            Ok(None)
        }
    }
}

fn description(value: &str) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty() {
        return Err("Completa la descripción del título.".into());
    }
    Ok(value.into())
}

#[cfg(test)]
mod tests;
