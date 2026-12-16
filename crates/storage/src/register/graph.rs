use std::collections::{HashMap, HashSet};

use powerchost_domain::{validate_workspace, Analysis, Project, ProjectCatalogs};
use rusqlite::TransactionBehavior;

use super::{
    receipt, require_draft, same_registration, validate_registration_with_resources, Target,
};
use crate::{
    advance_revision, catalog, check_revision, database_error, load_snapshot, project_data, write,
    Store, StoredWorkspace,
};

impl Store {
    /// Register a complete graph in one transaction. IDs must be new in the
    /// destination revision; links to already persisted descendants are valid.
    pub fn register_analysis_graph(
        &mut self,
        expected_revision: u64,
        request: &Project,
        budget_id: &str,
        analyses: &[Analysis],
        catalogs: Option<&ProjectCatalogs>,
    ) -> Result<StoredWorkspace, String> {
        if analyses.is_empty() {
            return Err("Selecciona al menos un análisis para registrar.".into());
        }
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        let mut snapshot = load_snapshot(&tx).map_err(database_error)?;
        let receipt_key = format!(
            "graph:{}",
            serde_json::to_string(analyses).map_err(|e| e.to_string())?
        );
        if snapshot.revision != expected_revision {
            let stored = snapshot
                .data
                .projects
                .iter()
                .find(|p| p.id == request.id)
                .and_then(|p| p.budgets.iter().find(|b| b.id == budget_id));
            let identical = stored.is_some_and(|b| {
                let indexed: HashMap<_, _> =
                    b.analyses.iter().map(|a| (a.id.as_str(), a)).collect();
                analyses.iter().all(|analysis| {
                    indexed
                        .get(analysis.id.as_str())
                        .is_some_and(|saved| same_registration(saved, analysis))
                })
            });
            if expected_revision.checked_add(1) == Some(snapshot.revision)
                && identical
                && receipt::exists(&tx, budget_id, &receipt_key).map_err(database_error)?
            {
                tx.commit().map_err(database_error)?;
                return Ok(snapshot);
            }
            check_revision(expected_revision, snapshot.revision)?;
        }
        let mut ids = HashSet::new();
        let resources: HashSet<_> = snapshot
            .data
            .resources
            .iter()
            .map(|r| r.id.as_str())
            .collect();
        for analysis in analyses {
            if analysis.id.trim().is_empty() || !ids.insert(analysis.id.as_str()) {
                return Err("Los análisis deben tener identificadores distintos.".into());
            }
            validate_registration_with_resources(analysis, &request.id, &resources)?;
        }
        let target = Target::prepare(&mut snapshot.data, request, budget_id)?;
        let catalogs_changed = target.new_project
            && catalogs.is_some_and(|draft| {
                project_data::include_referenced_catalogs(
                    &mut snapshot.data.catalogs,
                    request,
                    budget_id,
                    draft,
                )
            });
        let project = &mut snapshot.data.projects[target.project];
        let budget = &mut project.budgets[target.budget];
        require_draft(budget)?;
        let existing: HashSet<_> = budget.analyses.iter().map(|a| a.id.as_str()).collect();
        if analyses
            .iter()
            .any(|new| existing.contains(new.id.as_str()))
        {
            return Err("El identificador ya corresponde a un análisis de esta revisión.".into());
        }
        let first = budget.analyses.len();
        if target.new_project {
            project.group_number =
                Some(catalog::group_number(&tx, &project.id).map_err(database_error)?);
        }
        for analysis in analyses {
            let mut registered = analysis.clone();
            registered.code = Some(
                catalog::analysis_code(&tx, &project.id, &analysis.id).map_err(database_error)?,
            );
            budget.analyses.push(registered);
        }
        validate_workspace(&snapshot.data)?;
        let project = &snapshot.data.projects[target.project];
        let budget = &project.budgets[target.budget];
        if target.new_project {
            write::insert_project(&tx, project, target.project).map_err(database_error)?;
        } else if target.new_budget {
            write::insert_budget(&tx, &project.id, budget, target.budget)
                .map_err(database_error)?;
        } else {
            for (position, analysis) in budget.analyses.iter().enumerate().skip(first) {
                write::insert_analysis(&tx, budget_id, analysis, position)
                    .map_err(database_error)?;
            }
        }
        if catalogs_changed {
            project_data::write_catalogs(&tx, &snapshot.data.catalogs).map_err(database_error)?;
        }
        snapshot.revision = advance_revision(&tx, snapshot.revision)?;
        receipt::record(&tx, budget_id, &receipt_key).map_err(database_error)?;
        tx.commit().map_err(database_error)?;
        Ok(snapshot)
    }
}
