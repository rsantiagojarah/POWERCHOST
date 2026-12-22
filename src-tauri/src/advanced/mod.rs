pub(crate) mod formulas;
pub(crate) mod print_assistant;
pub(crate) mod programming;

use powerchost_domain::{Budget, Resource};
use powerchost_storage::Store;

fn budget_context(
    store: &Store,
    budget_id: &str,
    revision: u64,
) -> Result<(Budget, Vec<Resource>), String> {
    let workspace = store.load()?;
    if workspace.revision != revision {
        return Err(
            "Los datos del presupuesto cambiaron. Vuelve a cargarlos antes de continuar.".into(),
        );
    }
    let budget = workspace
        .data
        .projects
        .into_iter()
        .flat_map(|project| project.budgets)
        .find(|budget| budget.id == budget_id)
        .ok_or("El presupuesto solicitado no existe.")?;
    Ok((budget, workspace.data.resources))
}
