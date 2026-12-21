use chrono::{Datelike, Days, NaiveDate};
use powerchost_programming::ScheduledTask;

use crate::{periods::date, Period, PlanningOptions};

const LIMIT: usize = 1_000;

impl PlanningOptions {
    pub fn validate(&self) -> Result<(), String> {
        match self.mode.as_str() {
            "theory" | "custom" if !(1..=366).contains(&self.period_days) => {
                return Err("Los periodos deben tener entre 1 y 366 días.".into());
            }
            "fixed" if !(1..=31).contains(&self.fixed_day) => {
                return Err("El día fijo del mes debe estar entre 1 y 31.".into());
            }
            "twice" if !(1..=31).contains(&self.second_day) => {
                return Err("El primer cierre del mes debe estar entre 1 y 31.".into());
            }
            "weekday" if !(1..=7).contains(&self.weekday) => {
                return Err("El día de la semana debe estar entre 1 y 7.".into());
            }
            "theory" | "month" | "fixed" | "twice" | "weekday" | "custom" => {}
            _ => return Err("El tipo de corte de programación no es válido.".into()),
        }
        if !self.ignore_cuts {
            let cuts = self.cuts()?;
            if self.mode == "custom" && cuts.is_empty() {
                return Err("Agrega al menos una fecha para los cortes exclusivos.".into());
            }
        }
        Ok(())
    }

    fn cuts(&self) -> Result<Vec<NaiveDate>, String> {
        let mut cuts = self
            .cut_dates
            .iter()
            .map(|value| iso_date(value))
            .collect::<Result<Vec<_>, _>>()?;
        cuts.sort_unstable();
        if cuts.len() >= LIMIT || cuts.windows(2).any(|dates| dates[0] == dates[1]) {
            return Err("Revisa las fechas de corte duplicadas o el límite de periodos.".into());
        }
        Ok(cuts)
    }
}

pub(crate) fn create_periods(
    tasks: &[ScheduledTask],
    start: &str,
    finish: &str,
    options: &PlanningOptions,
) -> Result<Vec<Period>, String> {
    options.validate()?;
    let task_start = tasks.iter().map(|task| task.start.as_str()).min();
    let task_finish = tasks.iter().map(|task| task.finish.as_str()).max();
    let task_start = iso_date(task_start.ok_or("Obtén las fechas de Project para programar.")?)?;
    let task_finish = iso_date(task_finish.ok_or("Obtén las fechas de Project para programar.")?)?;
    let start = if start.is_empty() {
        task_start
    } else {
        iso_date(start)?
    };
    let finish = if finish.is_empty() {
        task_finish
    } else {
        iso_date(finish)?
    };
    if start > task_start || finish < task_finish || start > finish {
        return Err("El horizonte debe contener todas las fechas de las partidas.".into());
    }

    let mut cuts = if options.ignore_cuts {
        vec![]
    } else {
        options.cuts()?
    };
    if cuts.iter().any(|cut| !(start..=finish).contains(cut)) {
        return Err("Los cortes personalizados deben quedar dentro del horizonte.".into());
    }
    if options.mode != "custom" || options.ignore_cuts {
        let mut cursor = start;
        loop {
            let end = automatic_cut(cursor, options).min(finish);
            cuts.push(end);
            if end == finish {
                break;
            }
            if cuts.len() > 2 * LIMIT {
                return Err(too_many());
            }
            cursor = end.succ_opt().ok_or_else(too_many)?;
        }
    }
    cuts.push(finish);
    cuts.sort_unstable();
    cuts.dedup();
    if cuts.len() > LIMIT {
        return Err(too_many());
    }
    let starts = std::iter::once(start).chain(cuts.iter().filter_map(|cut| cut.succ_opt()));
    Ok(starts
        .zip(&cuts)
        .map(|(start, &finish)| Period {
            start,
            finish,
            days: (finish - start).num_days() + 1,
        })
        .collect())
}

fn automatic_cut(start: NaiveDate, options: &PlanningOptions) -> NaiveDate {
    let shift = |days| {
        start
            .checked_add_days(Days::new(u64::from(days)))
            .unwrap_or(NaiveDate::MAX)
    };
    match options.mode.as_str() {
        "month" => month_day(start, 31),
        "fixed" => {
            let this_month = month_day(start, options.fixed_day);
            if this_month >= start {
                this_month
            } else {
                month_day(
                    month_day(start, 31).succ_opt().unwrap_or(NaiveDate::MAX),
                    options.fixed_day,
                )
            }
        }
        "twice" => {
            let first = month_day(start, options.second_day);
            if first >= start {
                first
            } else {
                month_day(start, 31)
            }
        }
        "weekday" => shift((options.weekday + 7 - start.weekday().number_from_monday()) % 7),
        _ => shift(options.period_days - 1),
    }
}

fn month_day(date: NaiveDate, day: u32) -> NaiveDate {
    (1..=day)
        .rev()
        .find_map(|candidate| date.with_day(candidate))
        .unwrap_or(NaiveDate::MAX)
}

fn iso_date(value: &str) -> Result<NaiveDate, String> {
    let parsed = date(value)?;
    if value.len() != 10 || parsed.year() <= 0 || parsed.to_string() != value {
        return Err(format!("Usa el formato AAAA-MM-DD en la fecha {value}."));
    }
    Ok(parsed)
}

fn too_many() -> String {
    "El calendario contiene demasiados periodos. Amplía los cortes.".into()
}
