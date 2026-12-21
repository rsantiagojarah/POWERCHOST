use super::{export, fixture, json, totals, Bridge, Value, PROJECT_SCRIPT, TOKEN};

fn bridge() -> Bridge {
    let script = PROJECT_SCRIPT.replace(
        "default { throw 'Acción de programación desconocida.' }",
        r#"
        'xml' {
            $plan = $request.data
            $file = $plan.path
            Write-ProjectXml $plan $file ([datetime]'2030-05-16T08:15:00')
            $doc = [xml]::new()
            $doc.Load($file)
            $row = $doc.Project.Tasks.Task[4]
            @{
                start=$doc.Project.StartDate; day=$doc.Project.MinutesPerDay
                name=$doc.Project.Tasks.Task[0].Name; count=$doc.Project.Tasks.Task.Count
                first=$doc.Project.Tasks.Task[1].Milestone; title=$doc.Project.Tasks.Task[3].Summary
                id=$row.ID; label=$row.Name; depth=$row.OutlineLevel; cost=$row.FixedCost
                duration=$row.Duration; marker=$row.ExtendedAttribute[1].Value
            }
        }
        'fallback' {
            $plan = $request.data
            $script:doc = [pscustomobject]@{
                FullName='nuevo'; Path=''; Tasks=@(); Resources=@()
                ProjectSummaryTask=[pscustomobject]@{ Text30=$plan.document_marker }
            }
            function Invoke-ProjectApp { return $script:doc }
            function Import-ProjectXml($app, $file) {
                if ($plan.partial_load) { $script:doc.Tasks=@(1) }
                if ($plan.switched) { $script:doc.ProjectSummaryTask.Text30='otro' }
                throw 'Falla de Project'
            }
            Add-ProjectXml $null $script:doc $plan 'temporal.xml'
        }
        'prepare' {
            function Initialize-ProjectXml { throw 'Sin interoperabilidad de Office' }
            Populate-ProjectInBulk $null ([pscustomobject]@{ ProjectStart=[datetime]::Today }) $request.data $null
        }
        "#,
    );
    Bridge::start(&script).unwrap()
}

fn plan() -> Value {
    let request = export::request(&fixture(), &totals(), TOKEN).unwrap();
    serde_json::to_value(request).unwrap()
}

#[test]
fn bulk_xml_encodes_project_values_and_uses_total_hours() {
    let dir = tempfile::tempdir().unwrap();
    let mut data = plan();
    data["path"] = json!(dir.path().join("carga.xml"));
    data["hours_per_day"] = json!("7.5");
    data["rows"][0]["name"] = json!("Peña & <puente>");
    data["rows"][4]["partial"] = json!("1629.54");
    data["rows"][4]["duration_minutes"] = json!(25455);
    let actual: Value = bridge().request("xml", &data).unwrap();
    assert_eq!(
        actual,
        json!({
            "start":"2030-05-16T08:15:00", "day":"450", "name":"Peña & <puente>",
            "count":7, "first":"1", "title":"1", "id":"5", "label":"01.01",
            "depth":"4", "cost":"162954", "duration":"PT424H15M0S",
            "marker":data["rows"][4]["marker"]
        })
    );
}

#[test]
fn bulk_falls_back_only_on_an_unchanged_empty_document() {
    let mut bridge = bridge();
    assert!(!bridge.request::<bool>("fallback", &plan()).unwrap());
    for key in ["partial_load", "switched"] {
        let mut data = plan();
        data[key] = json!(true);
        let err = bridge.request::<bool>("fallback", &data).unwrap_err();
        assert!(err.contains("documento"), "{err}");
    }
}

#[test]
fn bulk_respects_disabled_template_and_unavailable_interop() {
    let mut bridge = bridge();
    let dir = tempfile::tempdir().unwrap();
    let mut data = plan();
    data["template_path"] = json!(dir.path().join("base.mpp"));
    data["format_bars"] = json!(false);
    assert!(!bridge.request::<bool>("prepare", &data).unwrap());
    assert!(!dir.path().join("base.xml").exists());
    data["format_bars"] = json!(true);
    assert!(!bridge.request::<bool>("prepare", &data).unwrap());
    assert!(dir.path().join("base.xml").exists());
}

#[test]
fn bulk_does_not_silently_round_fractions_of_a_cent() {
    let dir = tempfile::tempdir().unwrap();
    let mut data = plan();
    data["path"] = json!(dir.path().join("carga.xml"));
    data["rows"][4]["partial"] = json!("152.214");
    let error = bridge().request::<Value>("xml", &data).unwrap_err();
    assert!(error.contains("decimales"), "{error}");
}
