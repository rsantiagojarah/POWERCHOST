use std::time::{Duration, Instant};

use serde_json::{json, Value};

use crate::project_bridge::Bridge;

#[test]
fn powershell_bridge_preserves_utf8_and_retains_session_after_a_com_error() {
    let script = r#"
        [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
        [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
        $requests = 0
        while ($null -ne ($line = [Console]::In.ReadLine())) {
            $request = ConvertFrom-Json -InputObject $line
            $requests++
            $response = if ($request.action -eq 'fail') {
                @{ status = 'error'; message = 'error de prueba' }
            } else {
                @{ status = 'ok'; result = @{ requests = $requests; data = $request.data } }
            }
            [Console]::Out.WriteLine((ConvertTo-Json -InputObject $response -Depth 5 -Compress))
        }
    "#;
    let mut bridge = Bridge::start(script).unwrap();
    let input = json!({"name": "Medición | ' ; $variable \" ` Rodríguez"});
    let first: Value = bridge.request("read", &input).unwrap();
    assert_eq!(first, json!({ "requests": 1, "data": input }));
    assert_eq!(
        bridge.request::<()>("fail", &()).unwrap_err(),
        "error de prueba"
    );
    let second: Value = bridge.request("read", &input).unwrap();
    assert_eq!(second, json!({ "requests": 3, "data": input }));
}

#[test]
fn powershell_bridge_drains_stdout_and_stderr_before_input_is_consumed() {
    let script = r#"
        [Console]::Out.WriteLine('{"status":"ok","result":"' + ('a' * 131072) + '"}')
        [Console]::Error.WriteLine('b' * 131072)
        [void][Console]::In.ReadLine()
    "#;
    let mut bridge = Bridge::start(script).unwrap();
    let output: String = bridge
        .request_with_timeout("read", &"c".repeat(131072), Duration::from_secs(10))
        .unwrap();
    assert_eq!(output.len(), 131072);
}

#[test]
fn powershell_bridge_times_out_even_while_stdin_is_blocked() {
    let start = Instant::now();
    let mut bridge = Bridge::start("Start-Sleep -Seconds 15").unwrap();
    let error = bridge
        .request_with_timeout::<()>("read", &"a".repeat(131072), Duration::from_millis(800))
        .unwrap_err();

    assert!(error.contains("tardó demasiado"), "{error}");
    assert!(start.elapsed() < Duration::from_secs(8));
    assert!(!bridge.is_connected());
}
