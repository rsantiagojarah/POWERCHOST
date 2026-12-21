use super::plan::{Current, Plan, Reading};
use super::*;
use powerchost_programming::{export_planned, read_planned, update_planned, ProjectSession};

type Session = Option<(String, ProjectSession)>;

fn matching<'a>(pending: &'a mut Session, token: &str) -> Option<&'a mut ProjectSession> {
    pending
        .as_mut()
        .filter(|(key, _)| key == token)
        .map(|(_, p)| p)
}

fn with_project<T>(
    app: AppHandle,
    id: String,
    revision: u64,
    version: u64,
    action: impl FnOnce(Current, &mut Store, &mut Session) -> Result<T, String>,
) -> Result<T, String> {
    let state = app.state::<AppState>();
    let mut pending = state
        .project_session
        .lock()
        .map_err(|_| "No se pudo acceder a Project.")?;
    let mut store = Store::open(&state.database)?;
    let current = Current::load(&store, &id, revision, Some(version), true)?;
    action(current, &mut store, &mut pending)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn send_plan(
    app: AppHandle,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
    update: bool,
) -> Result<Plan, String> {
    background(move || {
        with_project(
            app,
            budget_id,
            expected_revision,
            expected_version,
            |c, store, pending| send(c, store, pending, update),
        )
    })
    .await
}

pub(super) fn send(
    mut c: Current,
    store: &mut Store,
    pending: &mut Session,
    update: bool,
) -> Result<Plan, String> {
    let prefs = &c.data.extra.preferences;
    let bars = prefs.settings.format_bars;
    let new_session = if update {
        let token = c
            .data
            .export_token
            .as_deref()
            .ok_or("Primero exporta a Project.")?;
        update_planned(
            &c.budget,
            &c.totals,
            token,
            &prefs.crews,
            bars,
            matching(pending, token),
        )?;
        None
    } else {
        let token = uuid::Uuid::new_v4().to_string();
        let workspace = store.load()?;
        if workspace.revision != c.revision {
            return Err("El proyecto cambió. Vuelve a cargarlo antes de exportar.".into());
        }
        let project = workspace
            .data
            .projects
            .iter()
            .find(|p| p.budgets.iter().any(|b| b.id == c.budget.id))
            .ok_or("No se encontró la obra para el encabezado de Project.")?;
        let session = export_planned(&c.budget, &c.totals, &token, &prefs.crews, bars, project)?;
        c.data.export_token = Some(token.clone());
        Some((token, session))
    };
    mark_sent(&mut c, update)?;
    let result = c.save(store).map_err(|e| {
        format!(
            "Project se modificó pero no se pudo registrar el vínculo. Revisa ambos archivos. {e}"
        )
    })?;
    if new_session.is_some() {
        *pending = new_session;
    }
    Ok(result)
}

pub(super) fn mark_sent(c: &mut Current, update: bool) -> Result<(), String> {
    c.data.extra.linked_crews = c.data.extra.preferences.crews.clone();
    c.data.basis = basis(&c.budget, &c.totals)?;
    c.data.extra.awaiting_dates = update && c.data.schedule.is_some();
    if !update {
        c.data.schedule = None;
        c.data.extra.horizon = None;
    }
    Ok(())
}

fn fetch(c: &Current, pending: &mut Session) -> Result<Reading, String> {
    if c.stale() {
        return Err("Actualiza Project antes de obtener las fechas.".into());
    }
    let token = c
        .data
        .export_token
        .as_deref()
        .ok_or("Primero exporta a Project.")?;
    let (schedule, start, finish) = read_planned(&c.budget, token, matching(pending, token))?;
    Ok(Reading {
        schedule,
        start,
        finish,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn read_plan(
    app: AppHandle,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
) -> Result<Reading, String> {
    background(move || {
        with_project(
            app,
            budget_id,
            expected_revision,
            expected_version,
            |c, _, session| fetch(&c, session),
        )
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn accept_plan(
    app: AppHandle,
    budget_id: String,
    expected_revision: u64,
    expected_version: u64,
    reading: Reading,
) -> Result<Plan, String> {
    background(move || {
        with_project(
            app,
            budget_id,
            expected_revision,
            expected_version,
            |c, store, session| confirm(c, store, reading, |current| fetch(current, session)),
        )
    })
    .await
}

pub(super) fn confirm(
    mut current: Current,
    store: &mut Store,
    reading: Reading,
    read_again: impl FnOnce(&Current) -> Result<Reading, String>,
) -> Result<Plan, String> {
    if read_again(&current)? != reading {
        return Err("El cronograma cambió durante la revisión. Vuelve a obtener fechas.".into());
    }
    current.data.schedule = Some(reading.schedule);
    current.data.extra.awaiting_dates = false;
    current.data.extra.horizon = Some((reading.start, reading.finish));
    current.save(store)
}
