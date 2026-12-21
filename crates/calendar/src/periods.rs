use chrono::{Days, NaiveDate};
use powerchost_programming::ScheduledTask;
use serde::Serialize;

use crate::CalendarOptions;

#[derive(Clone, Serialize)]
pub struct Period {
    pub start: NaiveDate,
    pub finish: NaiveDate,
    pub days: i64,
}

pub fn date(value: &str) -> Result<NaiveDate, String> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d").map_err(|_| format!("Fecha inválida: {value}."))
}

pub fn create(tasks: &[ScheduledTask], options: &CalendarOptions) -> Result<Vec<Period>, String> {
    let mut start = NaiveDate::MAX;
    let mut finish = NaiveDate::MIN;
    for task in tasks {
        let from = date(&task.start)?;
        let to = date(&task.finish)?;
        if to < from {
            return Err("Una actividad termina antes de su inicio.".into());
        }
        start = start.min(from);
        finish = finish.max(to);
    }
    if tasks.is_empty() {
        return Err("Obtén fechas de Project para generar el calendario.".into());
    }
    if options.cut_dates.is_empty() && !(1..=366).contains(&options.period_days) {
        return Err("Los periodos deben tener entre 1 y 366 días.".into());
    }
    let cuts = options
        .cut_dates
        .iter()
        .map(|value| date(value))
        .collect::<Result<Vec<_>, _>>()?;
    if cuts.windows(2).any(|pair| pair[0] >= pair[1])
        || cuts.iter().any(|cut| *cut < start || *cut >= finish)
    {
        return Err(
            "Ordena las fechas de corte y colócalas dentro del horizonte del proyecto.".into(),
        );
    }
    let mut periods = Vec::new();
    while start <= finish {
        let end = if cuts.is_empty() {
            start
                .checked_add_days(Days::new(u64::from(options.period_days - 1)))
                .unwrap_or(finish)
                .min(finish)
        } else {
            cuts.get(periods.len()).copied().unwrap_or(finish)
        };
        periods.push(Period {
            start,
            finish: end,
            days: (end - start).num_days() + 1,
        });
        if end == finish {
            break;
        }
        if periods.len() >= 1_000 {
            return Err("El calendario contiene demasiados periodos. Amplía los cortes.".into());
        }
        start = end
            .succ_opt()
            .ok_or("El horizonte de programación excede el rango admitido.")?;
    }
    Ok(periods)
}
