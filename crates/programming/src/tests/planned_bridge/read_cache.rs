use serde_json::{json, Value};

use super::{fixture, import, Bridge, PROJECT_SCRIPT, TOKEN};

#[test]
fn reuses_the_ordinary_week_without_reusing_partial_days() {
    let mut bridge = bridge();
    let result = read(&mut bridge, json!({ "minutes": [4920, 4860] }));
    assert_eq!(result["calls"], 10);
    assert_eq!(days(&result, 0)[0]["minutes"], 360);
    assert_eq!(days(&result, 1)[0]["minutes"], 300);
    assert_eq!(days(&result, 0).last().unwrap()["minutes"], 240);
    assert_eq!(days(&result, 0).len(), 11);
}

#[test]
fn caches_exact_intervals_for_exceptions_and_reloads_changes_on_every_read() {
    let mut bridge = bridge();
    let exception = json!({ "minutes": [4440, 4380], "exceptions": 1 });
    let result = read(&mut bridge, exception);
    assert_eq!(result["calls"], 16);
    assert!(!days(&result, 0)
        .iter()
        .any(|day| day["date"] == "2026-12-03"));

    let edited = json!({ "minutes": [4680, 4620], "work_weeks": 1 });
    let result = read(&mut bridge, edited);
    assert_eq!(result["calls"], 16);
    assert!(days(&result, 0)
        .iter()
        .any(|day| day == &json!({"date": "2026-12-03", "minutes": 240})));
}

#[test]
fn distinct_calendars_do_not_share_cached_minutes() {
    let mut bridge = bridge();
    let result = read(
        &mut bridge,
        json!({ "minutes": [4920, 3660], "named": true }),
    );
    assert_eq!(result["calls"], 18);
    assert_eq!(days(&result, 0)[1]["minutes"], 480);
    assert_eq!(days(&result, 1)[1]["minutes"], 360);
}

#[test]
fn unproved_calendar_uses_exact_intervals_and_still_checks_each_task_duration() {
    let mut bridge = bridge();
    let result = read(
        &mut bridge,
        json!({ "minutes": [4920, 4860], "unproved": true }),
    );
    assert_eq!(result["calls"], 16);
    let request = import::request_planned(&fixture(), TOKEN).unwrap();
    let error = bridge
        .request::<Value>(
            "test-read",
            &json!({ "input": request, "options": { "minutes": [4920, 4861], "unproved": true } }),
        )
        .unwrap_err();
    assert!(
        error.contains("no coinciden con la duración de la partida 01.02"),
        "{error}"
    );
}

fn days(result: &Value, task_index: usize) -> &[Value] {
    result["data"]["tasks"][task_index]["days"]
        .as_array()
        .unwrap()
}

#[test]
fn identical_intervals_share_days_only_within_one_calendar_and_still_check_minutes() {
    let mut bridge = bridge();
    let result = read(&mut bridge, json!({"minutes":[4920,4920],"same":true}));
    assert_eq!(result["shared"], true);
    assert_eq!(result["probes"], 0);
    assert_eq!(days(&result, 0), days(&result, 1));
    assert_ne!(
        result["data"]["tasks"][0]["marker"],
        result["data"]["tasks"][1]["marker"]
    );
    let named = read(
        &mut bridge,
        json!({"minutes":[4920,3720],"same":true,"named":true}),
    );
    assert_eq!(named["shared"], false);
    let request = import::request_planned(&fixture(), TOKEN).unwrap();
    let error = bridge
        .request::<Value>(
            "test-read",
            &json!({"input":request,"options":{"minutes":[4920,4921],"same":true}}),
        )
        .unwrap_err();
    assert!(error.contains("partida 01.02"), "{error}");
}

fn read(bridge: &mut Bridge, options: Value) -> Value {
    let request = import::request_planned(&fixture(), TOKEN).unwrap();
    bridge
        .request(
            "test-read",
            &json!({ "input": request, "options": options }),
        )
        .unwrap()
}

#[test]
fn only_an_empty_resource_pool_skips_assignment_lookups() {
    let mut bridge = bridge();
    let result = read(
        &mut bridge,
        json!({"minutes":[4920,4860],"resource_count":0}),
    );
    assert_eq!(result["assignments"], 0);
    let unknown = read(&mut bridge, json!({"minutes":[4920,4860]}));
    assert_eq!(unknown["assignments"], 2);
    let missing = read(
        &mut bridge,
        json!({"minutes":[4920,4860],"missing_pool":true}),
    );
    assert_eq!(missing["assignments"], 2);
    let request = import::request_planned(&fixture(), TOKEN).unwrap();
    let error = bridge
        .request::<Value>(
            "test-read",
            &json!({
                "input":request, "options":{"minutes":[4920,4860],"resource_count":1}
            }),
        )
        .unwrap_err();
    assert!(error.contains("calendarios de recursos"), "{error}");
}

fn bridge() -> Bridge {
    let script = PROJECT_SCRIPT.replace(
        "default { throw 'Acción de programación desconocida.' }",
        r#"
            'test-read' {
                $params = $request.data.options
                $ordinary = [pscustomobject]@{
                    Name = 'Estándar'; Guid = 'standard'; Enterprise = $false; ShiftMinutes = 480
                    Exceptions = [pscustomobject]@{ Count = [int]$params.exceptions }
                    WorkWeeks = [pscustomobject]@{ Count = [int]$params.work_weeks }
                }
                if ($params.unproved) { $ordinary.Enterprise = $null }
                $named = [pscustomobject]@{
                    Name = 'Corto'; Guid = 'short'; Enterprise = $false; ShiftMinutes = 360
                    Exceptions = [pscustomobject]@{ Count = 0 }
                    WorkWeeks = [pscustomobject]@{ Count = 0 }
                }
                $base = [pscustomobject]@{ Calendars = @{ 'Estándar' = $ordinary; 'Corto' = $named } }
                $base | Add-Member ScriptMethod Item { param($name) return $this.Calendars[$name] }
                $script:dateDifferenceCalls = 0
                function script:Invoke-ProjectApp($app, $name, $operation, $inputs) {
                    if ($name -ne 'DateDifference') { throw "Llamada inesperada: $name" }
                    $script:dateDifferenceCalls++
                    $from, $to, $calendar = $inputs
                    if ($from.DayOfWeek -in @('Saturday', 'Sunday')) { return 0 }
                    $shiftStart = $from.Date.AddHours(8)
                    $minutes = $calendar.ShiftMinutes
                    if ($from.Date -eq [datetime]'2026-12-03') {
                        if ($calendar.Exceptions.Count -gt 0) { return 0 }
                        if ($calendar.WorkWeeks.Count -gt 0) { $minutes = 240 }
                    }
                    $shiftEnd = $shiftStart.AddMinutes($minutes)
                    if ($from -lt $shiftStart) { $from = $shiftStart }
                    if ($to -gt $shiftEnd) { $to = $shiftEnd }
                    return [Math]::Max(0, ($to - $from).TotalMinutes)
                }
                $tasks = @(0, 1 | ForEach-Object {
                    $calendarName = if ($_ -eq 1 -and $params.named) { 'Corto' } else { '' }
                    [pscustomobject]@{
                        Text30 = $request.data.input.expected[$_].marker; Duration = $params.minutes[$_]
                        Manual = $false; Summary = $false; Active = $true; SplitParts = @(); Milestone = $false
                        Start = ([datetime]'2026-11-27T10:00:00').AddHours($_); Finish = [datetime]'2026-12-11T12:00:00'
                        Calendar = $calendarName
                        Assignments = @()
                    }
                })
                $script:probes = 0
                $script:assignmentReads = 0
                $script:count = $params.resource_count
                foreach ($task in $tasks) {
                    $task | Add-Member ScriptProperty Assignments {
                        $script:assignmentReads++
                        [pscustomobject]@{Count=[int]$script:count}
                    } -Force
                }
                if ($params.same) {
                    $tasks[1].Start = $tasks[0].Start
                    foreach ($task in $tasks) {
                        $task | Add-Member ScriptProperty Milestone { $script:probes++; $false } -Force
                    }
                }
                $script:exportProject = [pscustomobject]@{
                    Calendar = $ordinary; BaseCalendars = $base; Tasks = $tasks
                    Resources = [pscustomobject]@{ Count=$params.resource_count }
                    HoursPerDay = 8; Windows2 = @(1)
                    ProjectSummaryTask = [pscustomobject]@{
                        Text30 = $request.data.input.document_marker
                        Start = $tasks[0].Start
                        Finish = $tasks[0].Finish
                    }
                }
                if ($params.missing_pool) { $script:exportProject.Resources = $null }
                try { $data = Read-Project $request.data.input $false } catch {
                    throw "$($_.Exception.Message) $($_.ScriptStackTrace)"
                }
                @{ data = $data; calls = $script:dateDifferenceCalls; probes=$script:probes
                   assignments=$script:assignmentReads
                   shared=[object]::ReferenceEquals($data.tasks[0].days,$data.tasks[1].days) }
            }
        "#,
    );
    Bridge::start(&script).unwrap()
}
