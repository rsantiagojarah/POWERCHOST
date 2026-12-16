use std::collections::HashMap;

use rust_decimal::Decimal;

use crate::decimal::{add, divide, money, multiply, parse, percent, rounded_money, QUANTITY_SCALE};
use crate::{
    Analysis, AnalysisTotals, BudgetIssue, BudgetIssueKind, Component, ComponentMode,
    ComponentTotals, Resource, ResourceKind,
};

pub(crate) fn empty_analysis_issue(analysis: &Analysis) -> Option<BudgetIssue> {
    analysis.components.is_empty().then(|| BudgetIssue {
        analysis_id: analysis.id.clone(),
        component_id: None,
        node_id: None,
        kind: BudgetIssueKind::EmptyAnalysis,
        quantity: None,
    })
}

pub(crate) struct AnalysisCalculation {
    pub totals: AnalysisTotals,
    pub unit_price: Decimal,
    pub issues: Vec<BudgetIssue>,
}

enum Contribution {
    Ready {
        quantity: Decimal,
        price: Decimal,
        partial: Decimal,
    },
    PercentLabor(Decimal),
    Pending,
}

struct PendingInputs {
    factor: bool,
    price: bool,
}

impl PendingInputs {
    fn for_component(component: &Component, price: Option<Decimal>) -> Self {
        Self {
            factor: component.factor.is_empty(),
            price: component.mode != ComponentMode::PercentLabor && price.is_none(),
        }
    }

    fn any(&self) -> bool {
        self.factor || self.price
    }

    fn error(&self, resource: &Resource, field: &str) -> String {
        if self.factor {
            format!(
                "{field}: falta la cantidad, cuadrilla o porcentaje del insumo «{}».",
                resource.name
            )
        } else {
            format!(
                "{field}: falta el precio del insumo «{}» en este presupuesto.",
                resource.name
            )
        }
    }
}

pub(crate) fn has_pending_inputs(
    analysis: &Analysis,
    prices: &HashMap<&str, Decimal>,
    children: &HashMap<&str, (Decimal, bool)>,
) -> bool {
    analysis.components.iter().any(|component| {
        let price = if let Some(child) = component.sub_analysis_id.as_deref() {
            children
                .get(child)
                .and_then(|(price, pending)| (!pending).then_some(*price))
        } else {
            prices.get(component.resource_id.as_str()).copied()
        };
        PendingInputs::for_component(component, price).any()
    })
}

pub(crate) fn calculate_analysis(
    analysis: &Analysis,
    workday: Decimal,
    resources: &[Resource],
    resource_index: &HashMap<&str, usize>,
    prices: &HashMap<&str, Decimal>,
    children: &HashMap<&str, (Decimal, bool)>,
    allow_pending: bool,
) -> Result<AnalysisCalculation, String> {
    let field = format!("APU «{}»", analysis.name);
    let productivity = parse(&analysis.productivity, QUANTITY_SCALE, &field)?;
    let mut labor_cost = Decimal::ZERO;
    let mut contributions = Vec::with_capacity(analysis.components.len());
    let mut issues = Vec::new();

    for component in &analysis.components {
        if let Some(child) = component.sub_analysis_id.as_deref() {
            let child_value = children.get(child);
            let pending =
                component.factor.is_empty() || child_value.is_none_or(|(_, pending)| *pending);
            if pending {
                if !allow_pending {
                    return Err(format!("{field}: falta completar la subpartida «{child}»."));
                }
                issues.push(issue(
                    analysis,
                    component,
                    if component.factor.is_empty() {
                        BudgetIssueKind::Factor
                    } else {
                        BudgetIssueKind::Price
                    },
                    (!component.factor.is_empty()).then(|| component.factor.clone()),
                ));
                contributions.push(Contribution::Pending);
                continue;
            }
            let quantity = parse(&component.factor, QUANTITY_SCALE, &field)?;
            let price = child_value.expect("validado").0;
            contributions.push(Contribution::Ready {
                quantity,
                price,
                partial: rounded_money(multiply(quantity, price, &field)?),
            });
            continue;
        }
        let resource = &resources[resource_index[component.resource_id.as_str()]];
        let price = prices.get(resource.id.as_str()).copied();
        let pending = PendingInputs::for_component(component, price);
        if !allow_pending && pending.any() {
            return Err(pending.error(resource, &field));
        }
        if pending.factor {
            issues.push(issue(analysis, component, BudgetIssueKind::Factor, None));
            if pending.price {
                issues.push(issue(analysis, component, BudgetIssueKind::Price, None));
            }
            contributions.push(Contribution::Pending);
            continue;
        }
        let factor = parse(&component.factor, QUANTITY_SCALE, &field)?;
        if component.mode == ComponentMode::PercentLabor {
            contributions.push(Contribution::PercentLabor(factor));
            continue;
        }

        let crew = component.mode == ComponentMode::Crew;
        let (effort, quantity) = if crew {
            let effort = multiply(factor, workday, &field)?;
            (effort, divide(effort, productivity, &field)?)
        } else {
            (factor, factor)
        };
        let Some(price) = price else {
            issues.push(issue(
                analysis,
                component,
                BudgetIssueKind::Price,
                Some(quantity.normalize().to_string()),
            ));
            contributions.push(Contribution::Pending);
            continue;
        };
        let effort_cost = multiply(effort, price, &field)?;
        let cost = if crew {
            // Aplica el rendimiento al costo para preservar el redondeo de cada aporte.
            divide(effort_cost, productivity, &field)?
        } else {
            effort_cost
        };
        let partial = rounded_money(cost);
        if resource.kind == ResourceKind::Labor {
            labor_cost = add(labor_cost, partial, &field)?;
        }
        contributions.push(Contribution::Ready {
            quantity,
            price,
            partial,
        });
    }

    let mut unit_price = Decimal::ZERO;
    let mut components = Vec::with_capacity(analysis.components.len());
    for (component, contribution) in analysis.components.iter().zip(contributions) {
        let (quantity, price, partial) = match contribution {
            Contribution::Ready {
                quantity,
                price,
                partial,
            } => (quantity, price, partial),
            Contribution::PercentLabor(rate) => {
                (rate, labor_cost, percent(labor_cost, rate, &field)?)
            }
            Contribution::Pending => continue,
        };
        unit_price = add(unit_price, partial, &field)?;
        components.push(ComponentTotals {
            id: component.id.clone(),
            quantity: quantity.normalize().to_string(),
            unit_price: money(price),
            partial: money(partial),
        });
    }
    let totals = AnalysisTotals {
        id: analysis.id.clone(),
        unit_price: money(unit_price),
        components,
    };
    Ok(AnalysisCalculation {
        totals,
        unit_price,
        issues,
    })
}

fn issue(
    analysis: &Analysis,
    component: &Component,
    kind: BudgetIssueKind,
    quantity: Option<String>,
) -> BudgetIssue {
    BudgetIssue {
        analysis_id: analysis.id.clone(),
        component_id: Some(component.id.clone()),
        node_id: None,
        kind,
        quantity,
    }
}
