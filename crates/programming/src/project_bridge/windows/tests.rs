use super::*;

#[test]
fn starts_a_long_utf8_script_and_keeps_one_session() {
    let script = format!(
        "{}\n{}",
        "# programación y verificación de duración\n".repeat(1_500),
        r#"
        $count = 0
        while ($null -ne ($line = [Console]::In.ReadLine())) {
            $count++
            $request = ConvertFrom-Json -InputObject $line
            $result = '{0} / {1} / ejecución' -f $count, $request.data
            $reply = @{ status = 'ok'; result = $result }
            [Console]::Out.WriteLine((ConvertTo-Json -InputObject $reply -Compress))
        }
        "#
    );
    assert!(script.encode_utf16().count() > 40_000);
    let mut bridge = Bridge::start(&script).expect("inicia el mismo puente con el script largo");
    for (number, payload) in [(1, "planificación"), (2, "mañana: '$('"), (3, "revisión")] {
        let reply = bridge
            .request_with_timeout::<String>("read", &payload, Duration::from_secs(10))
            .unwrap();
        assert_eq!(reply, format!("{number} / {payload} / ejecución"));
    }
}
