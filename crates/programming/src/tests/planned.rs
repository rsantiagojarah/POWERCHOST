use crate::planned_time;

#[test]
fn planned_duration_uses_effective_quantity_and_divides_by_crews() {
    for (crews, days) in [(1, 53), (2, 27), (3, 18)] {
        assert_eq!(
            planned_time("2", "0.038", crews).unwrap(),
            ("52.6316".into(), days)
        );
    }
    assert_eq!(planned_time("0", "", 1).unwrap(), ("0.0000".into(), 0));
    assert!(planned_time("2", "0", 1).is_err());
    assert!(planned_time("2", "0.038", 0).is_err());
    assert!(planned_time("-2", "0.038", 1).is_err());
    assert_eq!(
        planned_time("7.9228162514264337593543950335", "2.641", 3)
            .unwrap()
            .1,
        1
    );
    assert_eq!(
        planned_time("6.0000000000000000000000000001", "2", 3).unwrap(),
        ("3.0000".into(), 2)
    );
}
