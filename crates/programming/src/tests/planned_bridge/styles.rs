use super::{json, Bridge, Value, PROJECT_SCRIPT};

#[test]
fn styles_the_task_name_separately_from_its_amounts_and_skips_leaf_overrides() {
    let script = PROJECT_SCRIPT.replace(
        "default { throw 'Acción de programación desconocida.' }",
        r#"
        'style' {
            function Invoke-ProjectApp($app, $name, $operation) {
                if ($name -ne 'ActiveProject') { throw $name }
                if ($app.SwitchDoc -and $app.Selected -like 'R3+0*') {
                    return [pscustomobject]@{FullName='Otro'}
                }
                $app.ActiveProject
            }
            $document = [pscustomobject]@{
                CurrentView='Gantt'; FullName='Proyecto'
                ProjectSummaryTask=[pscustomobject]@{Text30='activo'}
            }
            $app = [pscustomobject]@{
                ActiveProject=$document; Header=''; Selected=''; SwitchDoc=$request.data.switch
                Fonts=[Collections.Generic.List[object]]::new()
            }
            $app | Add-Member ScriptMethod FieldConstantToFieldName { "F$($args[0])" }
            $app | Add-Member ScriptMethod FilePageSetupHeader {
                $this.Header = $args[2]
                $true
            }
            $app | Add-Member ScriptMethod SelectRow {
                if (!$args[4]) { $this.Selected = '' }
                $this.Selected += "R$($args[0])+$([int]$args[2])"
                $true
            }
            $app | Add-Member ScriptMethod SelectTaskField {
                if (!$args[6]) { $this.Selected = '' }
                $this.Selected += "R$($args[0])-$($args[1])"
                $true
            }
            $app | Add-Member ScriptMethod FontEx {
                $this.Fonts.Add(@($this.Selected) + $args)
                $true
            }
            Set-ConstructionView $app $document $request.data
            @{ fonts=$app.Fonts.ToArray(); cell=$app.Selected; header=$app.Header }
        }
        "#,
    );
    let mut bridge = Bridge::start(&script).unwrap();
    let mut request = json!({
        "project_name":"Obra A & B", "location":"Arequipa",
        "rows":[{"depth":1},{"depth":2},{"depth":2},{"depth":3},
                {"depth":4},{"depth":5},{"depth":6,"marker":"item"},{"depth":3},{"depth":2}]
    });
    let result = bridge.request::<Value>("style", &request).unwrap();
    request["switch"] = json!(true);
    let error = bridge.request::<Value>("style", &request).unwrap_err();
    assert!(error.contains("Cambió el documento activo"), "{error}");
    assert_eq!(
        result["header"],
        "\n\n\nObra: Obra A && B\nUbicacion: Arequipa"
    );
    assert_eq!(result["cell"], "R1-F188743731");
    assert_eq!(
        result["fonts"],
        json!([
            ["R2+7", "Arial Narrow", 8, false, false, false],
            [
                "R3+0R4+0R5+0R6+0R8+0",
                "Arial Narrow",
                8,
                true,
                false,
                false
            ],
            ["R3-F188743694", "Times New Roman", 14, true, true, false],
            [
                "R4-F188743694R8-F188743694",
                "Arial Narrow",
                8,
                true,
                false,
                true
            ],
            ["R6-F188743694", "Arial Narrow", 8, true, true, false],
            ["R1+0", "Calibri", 11, true, false, false]
        ])
    );
}
