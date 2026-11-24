use rust_decimal::{Decimal, RoundingStrategy};

use crate::decimal::{add, multiply, parse, positive, QUANTITY_SCALE};
use crate::validation::{resource_index, validate_budget, BudgetValidation};
use crate::{Analysis, Budget, BudgetStatus, ComponentMode, Resource, ResourceKind};

/// Prepara la sustitución en todos los APU de la revisión sin modificar el presupuesto recibido.
pub fn replace_resource(
    budget: &Budget,
    resources: &[Resource],
    source_id: &str,
    destination_id: &str,
    factor: &str,
) -> Result<Vec<Analysis>, String> {
    if budget.status != BudgetStatus::Draft {
        return Err("La revisión cerrada solo permite consultar sus insumos.".into());
    }
    if source_id == destination_id {
        return Err("Elige insumos de origen y destino distintos.".into());
    }
    let factor = positive(factor, "Factor de conversión")?;
    let index = resource_index(resources)?;
    let source = index
        .get(source_id)
        .map(|&position| &resources[position])
        .ok_or("El insumo de origen no existe en el catálogo.")?;
    let destination = index
        .get(destination_id)
        .map(|&position| &resources[position])
        .ok_or("El insumo de destino no existe en el catálogo.")?;
    validate_budget(budget, &index, BudgetValidation::AllowPendingInDraft)?;

    let replacement = Replacement {
        source,
        destination,
        factor,
    };
    let mut analyses = budget.analyses.clone();
    let mut found_source = false;
    for analysis in &mut analyses {
        found_source |= replacement.apply(analysis)?;
    }
    if !found_source {
        return Err(format!(
            "El insumo «{}» no tiene usos en los análisis de esta revisión.",
            source.name
        ));
    }
    Ok(analyses)
}

struct Replacement<'a> {
    source: &'a Resource,
    destination: &'a Resource,
    factor: Decimal,
}

impl Replacement<'_> {
    fn apply(&self, analysis: &mut Analysis) -> Result<bool, String> {
        let Some(source) = component_position(analysis, self.source)? else {
            return Ok(false);
        };
        let destination = component_position(analysis, self.destination)?;
        let label = analysis_label(analysis);
        match (
            self.source.kind,
            self.destination.kind,
            analysis.components[source].mode,
        ) {
            (ResourceKind::Material, ResourceKind::Material, ComponentMode::Quantity) => {
                self.apply_quantity(analysis, source, destination, &label)?;
            }
            (ResourceKind::Labor, ResourceKind::Labor, ComponentMode::Crew) => {
                let unit = self.source.unit.trim();
                if unit.is_empty() || !unit.eq_ignore_ascii_case(self.destination.unit.trim()) {
                    return Err(format!(
                        "{label}: las cuadrillas requieren la misma unidad de mano de obra."
                    ));
                }
                if destination.is_some() {
                    return Err(format!("{label}: el insumo de destino ya figura en el análisis y la fusión por cuadrilla está pendiente."));
                }
                analysis.components[source]
                    .resource_id
                    .clone_from(&self.destination.id);
            }
            _ => {
                return Err(format!(
                    "{label}: el tipo de insumo o la forma de cálculo del aporte no admite este reemplazo."
                ));
            }
        }
        Ok(true)
    }

    fn apply_quantity(
        &self,
        analysis: &mut Analysis,
        source: usize,
        destination: Option<usize>,
        label: &str,
    ) -> Result<(), String> {
        let source_quantity = &analysis.components[source].factor;
        if let Some(destination) = destination {
            let target = &analysis.components[destination];
            if target.mode != ComponentMode::Quantity {
                return Err(format!(
                    "{label}: el aporte de destino debe ser de cantidad fija para fusionar."
                ));
            }
            if source_quantity.is_empty() || target.factor.is_empty() {
                return Err(format!(
                    "{label}: completa las cantidades pendientes para fusionar los aportes."
                ));
            }
            let converted = self.convert(source_quantity, label)?;
            let existing = parse(&target.factor, QUANTITY_SCALE, label)?;
            analysis.components[destination].factor =
                formatted_quantity(add(existing, converted, label)?);
            analysis.components.remove(source);
        } else {
            let converted = if source_quantity.is_empty() {
                String::new()
            } else {
                formatted_quantity(self.convert(source_quantity, label)?)
            };
            let target = &mut analysis.components[source];
            target.resource_id.clone_from(&self.destination.id);
            target.factor = converted;
        }
        Ok(())
    }

    fn convert(&self, value: &str, label: &str) -> Result<Decimal, String> {
        multiply(parse(value, QUANTITY_SCALE, label)?, self.factor, label)
    }
}

fn component_position(analysis: &Analysis, resource: &Resource) -> Result<Option<usize>, String> {
    let mut entries = analysis
        .components
        .iter()
        .enumerate()
        .filter(|(_, component)| component.resource_id == resource.id);
    let position = entries.next().map(|(index, _)| index);
    if entries.next().is_some() {
        return Err(format!(
            "{}: el insumo «{}» figura en varias filas.",
            analysis_label(analysis),
            resource.name
        ));
    }
    Ok(position)
}

fn analysis_label(analysis: &Analysis) -> String {
    match analysis.code {
        Some(code) => format!("APU {code} «{}»", analysis.name),
        None => format!("APU «{}»", analysis.name),
    }
}

fn formatted_quantity(quantity: Decimal) -> String {
    quantity
        .round_dp_with_strategy(
            QUANTITY_SCALE as u32,
            RoundingStrategy::MidpointAwayFromZero,
        )
        .normalize()
        .to_string()
}
