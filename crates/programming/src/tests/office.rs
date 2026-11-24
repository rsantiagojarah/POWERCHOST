use super::{fixture, totals, TOKEN};
use crate::{export_to_project, import_from_project};

#[test]
#[ignore = "Abre un documento nuevo y sin guardar en Microsoft Project de escritorio"]
fn office_round_trip_with_the_exported_document() {
    let mut budget = fixture();
    budget.name = "PowerChost - prueba de integración".into();
    let mut session = export_to_project(&budget, &totals(), TOKEN).unwrap();
    assert!(import_from_project(&budget, "obsoleto", Some(&mut session)).is_err());
    let schedule = import_from_project(&budget, TOKEN, Some(&mut session)).unwrap();

    assert_eq!(schedule.tasks.len(), 2);
    assert_eq!(schedule.tasks[0].node_id, "perfilado");
    assert_eq!(schedule.tasks[0].duration_minutes, 1920);
    assert_eq!(schedule.tasks[1].node_id, "compactado");
    assert_eq!(schedule.tasks[1].duration_minutes, 960);
}
