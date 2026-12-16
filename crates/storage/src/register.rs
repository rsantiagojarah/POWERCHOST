mod graph;
mod receipt;

use powerchost_domain::{
    validate_workspace, Analysis, Budget, BudgetStatus, Project, ProjectCatalogs, Workspace,
};
use rusqlite::{Connection, TransactionBehavior};
use std::collections::HashSet;

use crate::{
    advance_revision, catalog, check_revision, database_error, load_snapshot, project_data, write,
    Store, StoredWorkspace,
};

impl Store {
    pub fn register_analysis(
        &mut self,
        expected_revision: u64,
        project: &Project,
        budget_id: &str,
        analysis: &Analysis,
    ) -> Result<StoredWorkspace, String> {
        self.register_analysis_with_catalogs(expected_revision, project, budget_id, analysis, None)
    }

    pub fn register_analysis_with_catalogs(
        &mut self,
        expected_revision: u64,
        project: &Project,
        budget_id: &str,
        analysis: &Analysis,
        catalogs: Option<&ProjectCatalogs>,
    ) -> Result<StoredWorkspace, String> {
        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        let mut snapshot = load_snapshot(&transaction).map_err(database_error)?;
        let existing = snapshot
            .data
            .projects
            .iter()
            .find(|saved| saved.id == project.id)
            .and_then(|saved| saved.budgets.iter().find(|budget| budget.id == budget_id));
        let same_id = existing
            .and_then(|budget| budget.analyses.iter().find(|saved| saved.id == analysis.id));

        // A retry can advance the caller only when this registration is the latest write.
        if snapshot.revision != expected_revision {
            if expected_revision.checked_add(1) == Some(snapshot.revision)
                && same_id.is_some_and(|saved| same_registration(saved, analysis))
                && receipt::exists(&transaction, budget_id, &analysis.id).map_err(database_error)?
            {
                transaction.commit().map_err(database_error)?;
                return Ok(snapshot);
            }
            check_revision(expected_revision, snapshot.revision)?;
        }

        if let Some(budget) = existing {
            require_draft(budget)?;
            if let Some(saved) = same_id {
                if !same_registration(saved, analysis) {
                    return Err(
                        "El identificador ya corresponde a otro análisis de esta revisión.".into(),
                    );
                }
                transaction.commit().map_err(database_error)?;
                return Ok(snapshot);
            }
            if analysis.origin.is_some()
                && budget
                    .analyses
                    .iter()
                    .any(|saved| saved.origin == analysis.origin)
            {
                transaction.commit().map_err(database_error)?;
                return Ok(snapshot);
            }
        }

        validate_registration(analysis, &project.id, &snapshot.data)?;
        let target = Target::prepare(&mut snapshot.data, project, budget_id)?;
        let catalogs_changed = target.new_project
            && catalogs.is_some_and(|draft| {
                project_data::include_referenced_catalogs(
                    &mut snapshot.data.catalogs,
                    project,
                    budget_id,
                    draft,
                )
            });
        let project = &mut snapshot.data.projects[target.project];
        let budget = &mut project.budgets[target.budget];
        if target.new_project {
            project.group_number =
                Some(catalog::group_number(&transaction, &project.id).map_err(database_error)?);
        }
        let mut registered = analysis.clone();
        registered.code = Some(
            catalog::analysis_code(&transaction, &project.id, &analysis.id)
                .map_err(database_error)?,
        );
        budget.analyses.push(registered);
        validate_workspace(&snapshot.data)?;
        target
            .write(&transaction, &snapshot.data)
            .map_err(database_error)?;
        if catalogs_changed {
            project_data::write_catalogs(&transaction, &snapshot.data.catalogs)
                .map_err(database_error)?;
        }
        snapshot.revision = advance_revision(&transaction, snapshot.revision)?;
        receipt::record(&transaction, budget_id, &analysis.id).map_err(database_error)?;
        transaction.commit().map_err(database_error)?;
        Ok(snapshot)
    }
}

struct Target {
    project: usize,
    budget: usize,
    new_project: bool,
    new_budget: bool,
}

impl Target {
    fn prepare(data: &mut Workspace, request: &Project, budget_id: &str) -> Result<Self, String> {
        let project = data
            .projects
            .iter()
            .position(|saved| saved.id == request.id);
        if let Some(project) = project {
            if let Some(budget) = data.projects[project]
                .budgets
                .iter()
                .position(|saved| saved.id == budget_id)
            {
                return Ok(Self {
                    project,
                    budget,
                    new_project: false,
                    new_budget: false,
                });
            }
        }
        let mut budget = request
            .budgets
            .iter()
            .find(|budget| budget.id == budget_id)
            .ok_or("No se encontró la revisión de destino del análisis.")?
            .clone();
        require_draft(&budget)?;
        budget.analyses.clear();
        budget.prices.clear();
        for sub_budget in &mut budget.sub_budgets {
            sub_budget.nodes.clear();
        }

        if let Some(project) = project {
            let budgets = &mut data.projects[project].budgets;
            let index = budgets.len();
            budgets.push(budget);
            return Ok(Self {
                project,
                budget: index,
                new_project: false,
                new_budget: true,
            });
        }

        if request
            .folder_id
            .as_ref()
            .is_some_and(|id| !data.folders.iter().any(|folder| folder.id == *id))
        {
            return Err("Guarda la carpeta de la obra antes de registrar el análisis.".into());
        }
        let project = data.projects.len();
        data.projects.push(Project {
            budgets: vec![budget],
            ..request.clone()
        });
        Ok(Self {
            project,
            budget: 0,
            new_project: true,
            new_budget: true,
        })
    }

    fn write(&self, connection: &Connection, data: &Workspace) -> rusqlite::Result<()> {
        let project = &data.projects[self.project];
        if self.new_project {
            return write::insert_project(connection, project, self.project);
        }
        let budget = &project.budgets[self.budget];
        if self.new_budget {
            return write::insert_budget(connection, &project.id, budget, self.budget);
        }
        let position = budget.analyses.len() - 1;
        write::insert_analysis(connection, &budget.id, &budget.analyses[position], position)
    }
}

fn require_draft(budget: &Budget) -> Result<(), String> {
    if budget.status == BudgetStatus::Closed {
        return Err(format!(
            "El presupuesto cerrado «{}» solo admite consulta.",
            budget.name
        ));
    }
    Ok(())
}

fn validate_registration(
    analysis: &Analysis,
    project_id: &str,
    data: &Workspace,
) -> Result<(), String> {
    let resources: HashSet<_> = data
        .resources
        .iter()
        .map(|resource| resource.id.as_str())
        .collect();
    validate_registration_with_resources(analysis, project_id, &resources)
}

fn validate_registration_with_resources(
    analysis: &Analysis,
    project_id: &str,
    resources: &HashSet<&str>,
) -> Result<(), String> {
    catalog::validate_origin(analysis, project_id)?;
    if analysis.name.trim().is_empty() || analysis.unit.trim().is_empty() {
        return Err("Completa la descripción y la unidad del análisis.".into());
    }
    if analysis.components.iter().any(|component| {
        component.sub_analysis_id.is_none() && !resources.contains(component.resource_id.as_str())
    }) {
        return Err("Guarda los insumos nuevos antes de registrar este análisis.".into());
    }
    Ok(())
}

fn same_registration(saved: &Analysis, request: &Analysis) -> bool {
    let mut request = request.clone();
    request.code = saved.code;
    *saved == request
}
