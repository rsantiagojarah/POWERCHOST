use super::*;

#[test]
fn configura_cierres_sin_mover_los_cortes_base() {
    let (budget, totals, schedule) = value_case();
    let days = |options| {
        planning_report(
            &budget,
            &[],
            &totals,
            &schedule,
            "2025-12-31",
            "2026-03-12",
            &options,
            "value",
        )
        .unwrap()
        .periods
        .into_iter()
        .map(|period| period.finish.to_string())
        .collect::<Vec<_>>()
    };
    assert_eq!(
        days(PlanningOptions {
            mode: "month".into(),
            ..Default::default()
        }),
        ["2025-12-31", "2026-01-31", "2026-02-28", "2026-03-12"]
    );
    assert_eq!(
        days(PlanningOptions {
            mode: "fixed".into(),
            fixed_day: 30,
            ..Default::default()
        }),
        ["2026-01-30", "2026-02-28", "2026-03-12"]
    );
    assert_eq!(
        days(PlanningOptions {
            mode: "twice".into(),
            second_day: 10,
            ..Default::default()
        }),
        [
            "2025-12-31",
            "2026-01-10",
            "2026-01-31",
            "2026-02-10",
            "2026-02-28",
            "2026-03-10",
            "2026-03-12"
        ]
    );
    assert_eq!(
        days(PlanningOptions {
            cut_dates: vec!["2026-01-05".into()],
            ..Default::default()
        }),
        ["2026-01-05", "2026-01-29", "2026-02-28", "2026-03-12"]
    );
    assert_eq!(
        days(PlanningOptions {
            cut_dates: vec!["2026-01-05".into()],
            ignore_cuts: true,
            ..Default::default()
        }),
        ["2026-01-29", "2026-02-28", "2026-03-12"]
    );
    assert_eq!(
        days(PlanningOptions {
            mode: "custom".into(),
            cut_dates: vec!["2026-01-05".into()],
            ..Default::default()
        }),
        ["2026-01-05", "2026-03-12"]
    );
    assert_eq!(
        &days(PlanningOptions {
            mode: "weekday".into(),
            weekday: 1,
            ..Default::default()
        })[..2],
        ["2026-01-05", "2026-01-12"]
    );
    assert!(PlanningOptions {
        mode: "custom".into(),
        cut_dates: vec!["2026-2-01".into()],
        ..Default::default()
    }
    .validate()
    .is_err());
}
