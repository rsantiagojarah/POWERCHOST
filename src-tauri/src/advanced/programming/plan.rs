use super::*;
use powerchost_calendar::{planning_report, PlanningOptions, PlanningReport};
use powerchost_domain::{preview_budget, Resource};
use powerchost_programming::planned_time;
use std::collections::HashSet;

pub(super) use super::preferences::*;
pub(super) struct Current {
    pub budget: Budget,
    pub resources: Vec<Resource>,
    pub totals: BudgetTotals,
    pub basis: Basis,
    pub data: Programming,
    pub version: u64,
    pub revision: u64,
}

impl Current {
    pub fn load(
        store: &Store,
        id: &str,
        revision: u64,
        expected: Option<u64>,
        strict: bool,
    ) -> Result<Self, String> {
        let (budget, resources) = budget_context(store, id, revision)?;
        let totals = if strict {
            calculate_budget(&budget, &resources)?
        } else {
            preview_budget(&budget, &resources)?.totals
        };
        let basis = basis(&budget, &totals)?;
        let (version, mut data) = store
            .load_extension::<Programming>(id, FEATURE, revision)?
            .map(|e| (e.version, e.data))
            .unwrap_or_default();
        if expected.is_some_and(|v| v != version) {
            return Err(
                "La programación cambió. Vuelve a abrir la pestaña antes de continuar.".into(),
            );
        }

        if data.extra.horizon.is_none() {
            if let Some(schedule) = &data.schedule {
                let start = schedule.tasks.iter().map(|t| &t.start).min();
                let finish = schedule.tasks.iter().map(|t| &t.finish).max();
                data.extra.horizon = start.cloned().zip(finish.cloned());
            }
        }
        let valid: HashSet<_> = basis.items.iter().map(|i| &i.id).collect();
        data.extra
            .preferences
            .crews
            .retain(|id, _| valid.contains(id));
        Ok(Self {
            budget,
            resources,
            totals,
            basis,
            data,
            version,
            revision,
        })
    }

    pub fn stale(&self) -> bool {
        (self.data.export_token.is_some() || self.data.schedule.is_some())
            && (self.basis != self.data.basis || !self.data.extra.synced())
    }

    pub fn save(mut self, store: &mut Store) -> Result<Plan, String> {
        self.version = store.save_extension(
            &self.budget.id,
            FEATURE,
            self.revision,
            self.version,
            &self.data,
        )?;
        Ok(self.view())
    }

    pub(super) fn view(self) -> Plan {
        let stale = self.stale();
        let preferences = self.data.extra.preferences;
        let times = self
            .basis
            .items
            .into_iter()
            .map(|i| {
                let productivity = i.productivity.unwrap_or_default();
                let n = preferences.crews.get(&i.id).copied().unwrap_or(1);
                let (tu, duration, problem) = match planned_time(&i.quantity, &productivity, n) {
                    Ok((tu, d)) => (tu, Some(d), None),
                    Err(e) => (String::new(), None, Some(e)),
                };
                Timing {
                    id: i.id,
                    quantity: i.quantity,
                    productivity,
                    tu,
                    duration,
                    problem,
                }
            })
            .collect();
        let reading = self.data.schedule.map(|schedule| {
            let (start, finish) = self.data.extra.horizon.unwrap_or_default();
            Reading {
                schedule,
                start,
                finish,
            }
        });
        Plan {
            version: self.version,
            preferences,
            linked: self.data.export_token.is_some(),
            stale,
            awaiting_dates: self.data.extra.awaiting_dates,
            times,
            reading,
        }
    }

    pub(super) fn configure(&mut self, mut preferences: Preferences) -> Result<(), String> {
        preferences.validate()?;
        let settings = &preferences.settings;
        if !settings.ignore_cuts && !self.stale() && !self.data.extra.awaiting_dates {
            if let Some((start, finish)) = &self.data.extra.horizon {
                if settings
                    .cut_dates
                    .iter()
                    .any(|date| date < start || date > finish)
                {
                    return Err(format!(
                        "Elige cortes dentro del cronograma, de {start} a {finish}."
                    ));
                }
            }
        }
        let valid: HashSet<_> = self.basis.items.iter().map(|i| &i.id).collect();
        if preferences.crews.keys().any(|id| !valid.contains(id)) {
            return Err("Nc corresponde a una partida ajena al presupuesto.".into());
        }
        preferences.crews.retain(|_, n| *n != 1);
        self.data.extra.preferences = preferences;
        Ok(())
    }
}

#[tauri::command(rename_all = "snake_case")]
pub async fn load_plan(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
) -> Result<Plan, String> {
    let database = state.database.clone();
    background(move || {
        Ok(Current::load(
            &Store::open(database)?,
            &budget_id,
            expected_revision,
            None,
            false,
        )?
        .view())
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn save_plan(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
    preferences: Preferences,
) -> Result<Plan, String> {
    let database = state.database.clone();
    background(move || {
        let mut store = Store::open(database)?;
        let mut current = Current::load(
            &store,
            &budget_id,
            expected_revision,
            Some(expected_version),
            false,
        )?;
        current.configure(preferences)?;
        current.save(&mut store)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn plan_report(
    state: State<'_, AppState>,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
    options: PlanningOptions,
    kind: String,
) -> Result<PlanningReport, String> {
    let database = state.database.clone();
    background(move || {
        let c = Current::load(
            &Store::open(database)?,
            &budget_id,
            expected_revision,
            Some(expected_version),
            true,
        )?;
        if c.stale() {
            return Err("Actualiza Project y vuelve a obtener fechas.".into());
        }
        if c.data.extra.awaiting_dates {
            return Err("Obtén las fechas de Project después de actualizar.".into());
        }
        let schedule = c.data.schedule.ok_or("Debe obtener fechas primero.")?;
        let (start, finish) = c.data.extra.horizon.unwrap_or_default();
        planning_report(
            &c.budget,
            &c.resources,
            &c.totals,
            &schedule,
            &start,
            &finish,
            &options,
            &kind,
        )
    })
    .await
}
