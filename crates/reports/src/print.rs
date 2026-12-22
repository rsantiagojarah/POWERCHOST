mod costs;
mod formulas;
mod heading;
mod items;
mod package;
mod selection;
mod sheet;

use powerchost_domain::{
    calculate_budget, Budget, BudgetTotals, Project, ProjectCatalogs, Resource,
};
use powerchost_formula::FormulaDefinition;
pub use selection::PrintSelection;
use sheet::Sheet;
use std::path::Path;
use tempfile::NamedTempFile;

pub struct PrintFormula {
    pub id: String,
    pub definition: FormulaDefinition,
}

struct Context<'a> {
    project: &'a Project,
    budget: &'a Budget,
    totals: &'a BudgetTotals,
    resources: &'a [Resource],
    catalogs: &'a ProjectCatalogs,
}

#[derive(Clone, Copy)]
enum Kind {
    Summary,
    Budget,
    Analysis,
    Total,
    Supplies,
    Expenses,
    Group,
    Formula,
}

impl Kind {
    fn title(self) -> &'static str {
        match self {
            Self::Summary => "Resumen del Presupuesto",
            Self::Budget => "Presupuesto",
            Self::Analysis => "Análisis de Costos Unitarios",
            Self::Total => "Listado Total de Insumos",
            Self::Supplies => "Listado de Insumos",
            Self::Expenses => "Desagregado de Gastos Generales",
            Self::Group => "Agrupamiento Preliminar",
            Self::Formula => "Formula Polinomica",
        }
    }
    fn layout(self) -> &'static str {
        match self {
            Self::Summary => include_str!("print/layouts/summary.json"),
            Self::Budget => include_str!("print/layouts/budget.json"),
            Self::Analysis => include_str!("print/layouts/analysis.json"),
            Self::Total => include_str!("print/layouts/total.json"),
            Self::Supplies => include_str!("print/layouts/supplies.json"),
            Self::Expenses => include_str!("print/layouts/expenses.json"),
            Self::Group => include_str!("print/layouts/group.json"),
            Self::Formula => include_str!("print/layouts/formula.json"),
        }
    }
}

struct Report {
    name: String,
    kind: Kind,
    index: usize,
}
impl Report {
    fn render(
        &self,
        ctx: &Context,
        defs: &[PrintFormula],
        out: &mut std::fs::File,
    ) -> Result<(), String> {
        let mut sheet = Sheet::new(self.kind.layout())?;
        let i = self.index;
        let sub = matches!(self.kind, Kind::Budget | Kind::Analysis | Kind::Supplies).then_some(i);
        heading::header(&mut sheet, ctx, self.kind, sub);
        match self.kind {
            Kind::Summary => costs::summary(&mut sheet, ctx)?,
            Kind::Budget => items::budget(&mut sheet, ctx, i)?,
            Kind::Analysis => items::analyses(&mut sheet, ctx, i)?,
            Kind::Total | Kind::Supplies => costs::supplies(&mut sheet, ctx, sub)?,
            Kind::Expenses => costs::expenses(&mut sheet, ctx)?,
            Kind::Group | Kind::Formula => formulas::render(
                &mut sheet,
                ctx,
                &defs[i].definition,
                matches!(self.kind, Kind::Group),
            )?,
        }
        sheet.write(out, sub.map_or(0, |k| k + 1))
    }
}

pub fn export_print(
    project: &Project,
    budget: &Budget,
    resources: &[Resource],
    catalogs: &ProjectCatalogs,
    defs: &[PrintFormula],
    selection: &PrintSelection,
    dir: &Path,
) -> Result<usize, String> {
    if !dir.is_dir() {
        return Err("Selecciona una carpeta de destino existente.".into());
    }
    let jobs = selection.jobs(budget, defs)?;
    for job in &jobs {
        if dir
            .join(&job.name)
            .try_exists()
            .map_err(|e| format!("No se pudo comprobar {}: {e}", job.name))?
        {
            return Err(format!(
                "Ya existe {}. Elige otra carpeta o cambia el nombre del archivo existente.",
                job.name
            ));
        }
    }
    let totals = calculate_budget(budget, resources)?;
    let ctx = Context {
        project,
        budget,
        totals: &totals,
        resources,
        catalogs,
    };
    let mut staged = Vec::new();
    for job in &jobs {
        let mut temp = NamedTempFile::new_in(dir)
            .map_err(|e| format!("No se pudo crear un archivo en la carpeta elegida: {e}"))?;
        job.render(&ctx, defs, temp.as_file_mut())
            .map_err(|e| format!("{}: {e}", job.name))?;
        staged.push(temp);
    }
    for (i, file) in staged.into_iter().enumerate() {
        file.persist_noclobber(dir.join(&jobs[i].name))
            .map_err(|e| {
                let pending = jobs[i..]
                    .iter()
                    .map(|job| job.name.as_str())
                    .collect::<Vec<_>>()
                    .join(", ");
                format!(
                    "Se guardaron {i} de {} archivos. Pendientes: {pending}. {e}",
                    jobs.len()
                )
            })?;
    }
    Ok(jobs.len())
}
