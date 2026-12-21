mod merge;
mod modules;

use std::collections::HashSet;

use powerchost_domain::{validate_workspace, Project, ProjectCatalogs, Resource, Workspace};
use rusqlite::{params, TransactionBehavior};
use serde::{Deserialize, Serialize};

use crate::{database_error, tags::SqlTag, Store, StoredWorkspace};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ProjectArchive {
    pub format: String,
    pub version: u32,
    pub project: Project,
    pub resources: Vec<Resource>,
    pub catalogs: ProjectCatalogs,
    pub extensions: Vec<ArchiveExtension>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ArchiveExtension {
    pub budget_id: String,
    pub feature: String,
    pub payload: serde_json::Value,
}

impl ProjectArchive {
    pub fn validate(&self) -> Result<(), String> {
        if self.format != "powerchost.project" || !matches!(self.version, 1 | 2) {
            return Err(
                "El archivo no es una obra PowerChost compatible (versiones 1 y 2).".into(),
            );
        }
        if self.version == 1 && has_sub_analyses(&self.project) {
            return Err("Las subpartidas requieren un archivo de obra versión 2.".into());
        }
        let mut project = self.project.clone();
        project.folder_id = None;
        validate_workspace(&Workspace {
            projects: vec![project],
            resources: self.resources.clone(),
            catalogs: self.catalogs.clone(),
            ..Default::default()
        })?;
        modules::validate(self)
    }
}

fn has_sub_analyses(project: &Project) -> bool {
    project.budgets.iter().any(|b| {
        b.analyses.iter().any(|a| {
            a.components
                .iter()
                .any(|component| component.sub_analysis_id.is_some())
        })
    })
}

fn normalize_index(value: &str) -> Option<String> {
    let value = value.trim();
    let (base, suffix) = value
        .split_once('-')
        .map_or((value, None), |(base, suffix)| (base, Some(suffix)));
    if !(1..=2).contains(&base.len()) || !base.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    if suffix.is_some_and(|part| part.len() != 1 || !part.bytes().all(|byte| byte.is_ascii_digit()))
    {
        return None;
    }
    Some(format!(
        "{:0>2}{}",
        base,
        suffix.map_or(String::new(), |part| format!("-{part}"))
    ))
}

fn index_from_resource_code(code: &str) -> Option<String> {
    let (index, identifier) = code.trim().rsplit_once('-')?;
    if identifier.len() != 5 || !identifier.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    normalize_index(index).filter(|normalized| normalized == index)
}

impl Store {
    pub fn export_project(
        &self,
        project_id: &str,
        expected_revision: u64,
    ) -> Result<ProjectArchive, String> {
        let tx = self
            .connection
            .unchecked_transaction()
            .map_err(database_error)?;
        let saved = crate::load_snapshot(&tx).map_err(database_error)?;
        crate::check_revision(expected_revision, saved.revision)?;
        let mut project = saved
            .data
            .projects
            .iter()
            .find(|p| p.id == project_id)
            .cloned()
            .ok_or("Selecciona una obra guardada para exportar.")?;
        project.folder_id = None;
        let ids: HashSet<_> = project
            .budgets
            .iter()
            .flat_map(|b| {
                b.analyses
                    .iter()
                    .flat_map(|a| a.components.iter().map(|c| &c.resource_id))
                    .chain(b.prices.iter().map(|p| &p.resource_id))
                    .chain(merge::footer_resources(&b.footer))
            })
            .collect();
        let resources: Vec<Resource> = saved
            .data
            .resources
            .iter()
            .filter(|r| ids.contains(&r.id))
            .cloned()
            .collect();
        let used_indices: HashSet<String> = resources
            .iter()
            .flat_map(|resource: &Resource| {
                [
                    resource.unified_index.as_deref().and_then(normalize_index),
                    index_from_resource_code(&resource.code),
                ]
            })
            .flatten()
            .collect();
        let settings = project.settings.as_ref();
        let catalogs = ProjectCatalogs {
            clients: saved
                .data
                .catalogs
                .clients
                .into_iter()
                .filter(|c| settings.and_then(|s| s.client_id.as_ref()) == Some(&c.id))
                .collect(),
            locations: saved
                .data
                .catalogs
                .locations
                .into_iter()
                .filter(|l| settings.and_then(|s| s.location_id.as_ref()) == Some(&l.id))
                .collect(),
            currencies: saved
                .data
                .catalogs
                .currencies
                .into_iter()
                .filter(|c| {
                    project.budgets.iter().any(|b| b.currency == c.code)
                        || settings.is_some_and(|s| s.default_currency == c.code)
                })
                .collect(),
            unified_indices: saved
                .data
                .catalogs
                .unified_indices
                .into_iter()
                .filter(|index| index.source == "custom" && used_indices.contains(&index.code))
                .collect(),
            ..Default::default()
        };
        let extensions = modules::read(&tx, &project)?;
        let version = if has_sub_analyses(&project) { 2 } else { 1 };
        let archive = ProjectArchive {
            format: "powerchost.project".into(),
            version,
            project,
            resources,
            catalogs,
            extensions,
        };
        archive.validate()?;
        tx.commit().map_err(database_error)?;
        Ok(archive)
    }

    pub fn import_project(
        &mut self,
        expected_revision: u64,
        archive: &ProjectArchive,
        folder: Option<&str>,
    ) -> Result<(StoredWorkspace, String), String> {
        archive.validate()?;
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        let previous = crate::load_snapshot(&tx).map_err(database_error)?;
        crate::check_revision(expected_revision, previous.revision)?;
        if folder.is_some_and(|id| !previous.data.folders.iter().any(|f| f.id == id)) {
            return Err("La carpeta de destino ya no existe.".into());
        }
        let (mut data, budget_ids) = merge::prepare(&previous.data, archive, folder)?;
        validate_workspace(&data)?;
        crate::closed::protect(&previous.data, &data)?;
        let mut addition = Workspace {
            projects: vec![data.projects.last().unwrap().clone()],
            ..Default::default()
        };
        crate::catalog::normalize(&tx, &mut addition)?;
        let project = addition.projects.remove(0);
        let id = project.id.clone();
        for (position, resource) in data
            .resources
            .iter()
            .enumerate()
            .skip(previous.data.resources.len())
        {
            tx.execute(
                "INSERT INTO resources (id, code, name, unit, kind, unified_index, position)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    resource.id,
                    resource.code,
                    resource.name,
                    resource.unit,
                    resource.kind.tag(),
                    resource.unified_index,
                    i64::try_from(position).map_err(|_| "Demasiados insumos.")?
                ],
            )
            .map_err(database_error)?;
        }
        crate::project_data::write_catalogs(&tx, &data.catalogs).map_err(database_error)?;
        crate::write::insert_project(&tx, &project, previous.data.projects.len())
            .map_err(database_error)?;
        modules::write(&tx, archive, &budget_ids)?;
        *data.projects.last_mut().unwrap() = project;
        let revision = crate::advance_revision(&tx, previous.revision)?;
        tx.commit().map_err(database_error)?;
        Ok((StoredWorkspace { revision, data }, id))
    }
}
