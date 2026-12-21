use serde_json::{json, Value};

use super::{fixture, totals, TOKEN};
use crate::{export, import, project_bridge::Bridge, PROJECT_SCRIPT};

mod bulk;
mod read_cache;
mod styles;

#[test]
fn updates_only_the_matching_tasks_after_validating_the_whole_outline() {
    let (mut bridge, request) = fake_project();
    bridge.request::<()>("reparent", &()).unwrap();
    let error = bridge.request::<()>("update", &request).unwrap_err();
    assert!(error.contains("jerarquía"), "{error}");
    assert_eq!(
        bridge.request::<Value>("inspect", &()).unwrap(),
        json!({"minutes": [480, 480], "links": ["2", "2"], "bars": []})
    );
    bridge.request::<()>("setup", &request).unwrap();
    bridge.request::<()>("update", &request).unwrap();
    assert_eq!(
        bridge.request::<Value>("inspect", &()).unwrap(),
        json!({"minutes": [1920, 960], "links": ["2", "2"], "bars": []})
    );
}

#[test]
fn a_second_sync_validates_the_outline_but_does_not_start_an_undo_transaction() {
    let (mut bridge, request) = fake_project();
    bridge.request::<()>("update", &request).unwrap();
    bridge.request::<()>("update", &request).unwrap();
    assert_eq!(bridge.request::<u32>("transactions", &()).unwrap(), 1);
    bridge.request::<()>("reparent", &()).unwrap();
    let error = bridge.request::<()>("update", &request).unwrap_err();
    assert!(error.contains("jerarquía"), "{error}");
    assert_eq!(bridge.request::<u32>("transactions", &()).unwrap(), 1);
}

#[test]
fn restores_durations_when_project_refuses_a_later_change() {
    let (mut bridge, request) = fake_project();
    bridge.request::<()>("refuse", &()).unwrap();
    let error = bridge.request::<()>("update", &request).unwrap_err();
    assert!(
        error.contains("no conservó la duración de la partida 01.02"),
        "{error}"
    );
    assert_eq!(
        bridge.request::<Value>("inspect", &()).unwrap(),
        json!({"minutes": [480, 480], "links": ["2", "2"], "bars": []})
    );
}

#[test]
fn reads_milestones_and_preserves_native_bar_styles_even_when_formatting_is_enabled() {
    let (mut bridge, mut request) = fake_project();
    let budget = fixture();
    let expected = import::request(&budget, TOKEN).unwrap();
    let imported = bridge.request("import", &expected).unwrap();
    let (schedule, start, finish) =
        import::reconcile_planned(&budget, &expected, imported).unwrap();
    assert_eq!(
        (start.as_str(), finish.as_str()),
        ("2026-11-27", "2026-12-03")
    );
    assert_eq!(schedule.tasks[0].days[0].minutes, 480);
    assert_eq!(
        bridge.request::<Value>("inspect", &()).unwrap(),
        json!({"minutes": [480, 480], "links": ["2", "2"], "bars": []})
    );
    request["format_bars"] = json!(true);
    request["rows"][5]["duration_days"] = json!(0);
    request["rows"][5]["duration_minutes"] = json!(0);
    bridge.request::<()>("update", &request).unwrap();
    assert_eq!(
        bridge.request::<Value>("inspect", &()).unwrap(),
        json!({"minutes": [1920, 0], "links": ["2", "2"], "bars": []})
    );
}

#[test]
fn rejects_a_different_project_workday_before_reading_or_updating() {
    let (mut bridge, request) = fake_project();
    let expected = import::request_planned(&fixture(), TOKEN).unwrap();
    bridge.request::<()>("shorten-day", &()).unwrap();
    for (action, payload) in [
        ("import", serde_json::to_value(expected).unwrap()),
        ("update", request),
    ] {
        let error = bridge.request::<Value>(action, &payload).unwrap_err();
        assert!(error.contains("jornada"), "{error}");
    }
}

#[test]
fn export_links_only_the_finish_milestone_to_each_sub_budget_finish() {
    let (mut bridge, _) = fake_project();
    let mut budget = fixture();
    let mut second = budget.sub_budgets[0].clone();
    second.id = "otro".into();
    second.name = "Obras de arte".into();
    for node in &mut second.nodes {
        node.id.push_str("-2");
        if let Some(parent) = node.parent_id.as_mut() {
            parent.push_str("-2");
        }
    }
    budget.sub_budgets.push(second);
    let mut totals = totals();
    totals.nodes[0].partial = "1629.54".into();
    let mut extra = totals.nodes.clone();
    for node in &mut extra {
        node.id.push_str("-2");
    }
    totals.nodes.extend(extra);
    let plan =
        export::request_planned(&budget, &totals, TOKEN, &Default::default(), false).unwrap();
    let dependencies: Value = bridge.request("populate", &plan).unwrap();
    assert_eq!(
        dependencies["links"],
        json!([
            ["Termino de Obra", "Movimiento de tierras", 0],
            ["Termino de Obra", "Obras de arte", 0]
        ])
    );
    assert_eq!(dependencies["names"], json!(["perfilado", "perfilado"]));
    assert_eq!(dependencies["costs"], json!([1629.54, 1629.54]));
    assert_eq!(dependencies["estimated"], json!([false, false]));
}

fn fake_project() -> (Bridge, Value) {
    let request =
        export::request_planned(&fixture(), &totals(), TOKEN, &Default::default(), false).unwrap();
    let request = serde_json::to_value(request).unwrap();
    let script = PROJECT_SCRIPT.replace(
        "default { throw 'Acción de programación desconocida.' }",
        r#"
            'setup' {
                $rows = $request.data.rows
                $root = [pscustomobject]@{ Name = $rows[0].name; Text1 = ''; Summary = $true }
                $sub = [pscustomobject]@{ Name = $rows[2].name; Text1 = ''; Summary = $true; OutlineParent = $root }
                $title = [pscustomobject]@{ Name = $rows[3].name; Text1 = $rows[3].code; Summary = $true; OutlineParent = $sub }
                $tasks = @(4, 5 | ForEach-Object {
                    [pscustomobject]@{
                        ID = $_; Text30 = $rows[$_].marker; Duration = 480; ActualDuration = 0
                        Manual = $false; Summary = $false; Active = $true; SplitParts = @()
                        OutlineParent = $title; OutlineLevel = 4; Predecessors = '2'; Estimated = $false; Milestone = $false
                        Start = [datetime]'2026-11-27T08:00:00'; Finish = [datetime]'2026-11-27T16:00:00'
                        Calendar = ''; Assignments = @()
                    }
                })
                $milestone = [pscustomobject]@{
                    Active = $true; Milestone = $true; Summary = $false
                    Start = [datetime]'2026-12-03'; Finish = [datetime]'2026-12-03'
                }
                $script:exportProject = [pscustomobject]@{
                    ProjectSummaryTask = [pscustomobject]@{ Text30 = $request.data.document_marker }
                    Windows2 = @(1); HoursPerDay = 8; Tasks = @($tasks) + @($milestone)
                }
                $script:bars = [Collections.Generic.List[int]]::new()
                $script:transactions = 0
                function script:Invoke-ProjectApp($app, $name, $operation, $inputs) {
                    switch ($name) {
                        'ActiveProject' { return $script:exportProject }
                        'OpenUndoTransaction' { $script:transactions++; return }
                        'CloseUndoTransaction' { return }
                        'GetUndoListItem' { return 'Otra operación del usuario' }
                        'DateDifference' { return 480 }
                        'GanttBarFormat' { $script:bars.Add($inputs[0]); return $true }
                        default { throw "Llamada inesperada: $name" }
                    }
                }
            }
            'transactions' { $script:transactions }
            'inspect' {
                $items = @($script:exportProject.Tasks | Where-Object Text30)
                @{ minutes = @($items.Duration); links = @($items.Predecessors); bars = $script:bars.ToArray() }
            }
            'reparent' { $script:exportProject.Tasks[1].OutlineParent = [pscustomobject]@{ Text1 = 'otro'; Summary = $true } }
            'refuse' { Add-Member -InputObject $script:exportProject.Tasks[1] -MemberType ScriptProperty -Name Duration -Value { 480 } -SecondValue {} -Force }
            'shorten-day' { $script:exportProject.HoursPerDay = 6 }
            'populate' {
                $script:items = [Collections.Generic.List[object]]::new()
                $script:links = [Collections.Generic.List[object]]::new()
                $collection = [pscustomobject]@{}
                $collection | Add-Member ScriptMethod Add {
                    param($name)
                    $task = [pscustomobject]@{ Name = $name; Manual = $true; OutlineLevel = 1; Text1 = ''; Text30 = ''; Duration = 0; Estimated = $true; FixedCost = 0 }
                    if ($name -eq 'perfilado') {
                        # Simulate an automatic task already at its intended depth.
                        $task | Add-Member ScriptProperty Manual { $false } { throw 'Manual redundante' } -Force
                        $task | Add-Member ScriptProperty OutlineLevel { 4 } { throw 'Nivel redundante' } -Force
                        $task | Add-Member ScriptProperty Estimated { $false } { throw 'Estimado redundante' } -Force
                    }
                    $script:items.Add($task)
                    $task | Add-Member ScriptMethod LinkPredecessors {
                        param($from, $kind)
                        $script:links.Add(@($this.Name, $from.Name, $kind))
                    }
                    $task
                }
                $target = [pscustomobject]@{ HoursPerDay = 0; CurrencyCode = 'PEN'; Tasks = $collection; ProjectSummaryTask = [pscustomobject]@{ Text30 = '' } }
                Populate-Project $target $request.data
                $rows = @($script:items | Where-Object Text1 -eq '01.01')
                @{links=$script:links.ToArray(); names=$rows.Name; costs=$rows.FixedCost; estimated=$rows.Estimated}
            }
        "#,
    );
    let mut bridge = Bridge::start(&script).unwrap();
    bridge.request::<()>("setup", &request).unwrap();
    (bridge, request)
}
