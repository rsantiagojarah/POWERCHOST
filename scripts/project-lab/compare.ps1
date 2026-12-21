[CmdletBinding()]
param(
    [switch]$InspectView,
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{32}$')][string]$Classic,
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{32}$')][string]$Hybrid
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
if ((git -C $root branch --show-current) -cne 'pruebas/exportacion-project') { throw 'Solo para la rama de pruebas.' }
. "$PSScriptRoot/fixture.ps1"
foreach ($name in 'import','update','session') {
    $body=[IO.File]::ReadAllText("$root/crates/programming/src/$name.ps1")
    if ($name -eq 'session') { $body=$body.Substring(0,$body.IndexOf('while (')) }
    . ([ScriptBlock]::Create($body))
}
$app=[Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application')
$previous=Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
$projects=Invoke-ProjectApp $app 'Projects' 'GetProperty'
$results=@{}
foreach ($method in 'Classic','Hybrid') {
    $token=if ($method -eq 'Classic') { $Classic } else { $Hybrid }
    $request=New-Request (Join-Path ([Environment]::GetFolderPath('Desktop')) 'ejemplo.xml') $token
    $path=(Resolve-Path -LiteralPath "$root/target/project-lab/$token/POWERCHOST-$method-$token.mpp").Path
    $project=$null
    try {
        foreach ($existing in $projects) {
            if ($existing.FullName -ieq $path) { throw 'El archivo ya estaba abierto.' }
        }
        if (!$project) {
            if (!$app.FileOpenEx($path,$true)) { throw 'No se pudo abrir la copia.' }
            foreach ($existing in $projects) {
                if ($existing.FullName -ieq $path) { $project=$existing }
            }
        }
        if ($project.FullName -ine $path -or !$project.ReadOnly -or
            $project.ProjectSummaryTask.Text30 -cne $request.document_marker) { throw 'Documento no reconocido.' }
        if ($InspectView) {
            [void]$project.Activate()
            "Vista $method"
            Start-Sleep -Seconds 17
        }
        $script:exportApp=$app
        $script:exportProject=$project
        $read=Read-Project $request $false
        $changes=Get-PlannedChanges $project $request
        "$method al reabrir: $($read.tasks.Count) partidas, $($read.project_start) a $($read.project_finish), $($changes.Count) cambios previstos."
        if ($read.tasks.Count -ne 167 -or $changes.Count -ne 0) { throw 'No se recupero la vinculacion.' }
        $fields=$project.TaskTables.Item($project.CurrentTable).TableFields
        $results[$method]=@(
            "$($project.CurrentView)|$($project.CurrentTable)|$($project.Calendar.Name)|$($project.CurrencyCode)|$($project.HoursPerDay)"
            ($fields | ForEach-Object { "$($_.Field)|$($_.Title)|$($_.Width)|$($_.Align)" }) -join ';'
            foreach ($task in $project.Tasks) {
                $row=@($task.ID,$task.Name,$task.Text1,$task.Text2,$task.Text30,$task.OutlineLevel,
                    $task.Manual,$task.Estimated,$task.Type,$task.Milestone,$task.Summary,$task.Duration,
                    $task.Start,$task.Finish,$task.Cost,$task.FixedCost,$task.Predecessors,$task.ConstraintType)
                ($row -join '|').Replace($token,'TOKEN')
            }
        )
    } finally {
        if ($project -and $project.FullName -ieq $path -and $project.ReadOnly -and
            $project.ProjectSummaryTask.Text30 -ceq $request.document_marker) {
            [void]$project.Activate()
            Assert-ActiveLinkedProject $app $project
            if (!$app.FileCloseEx(0)) { throw 'No se pudo cerrar la copia de solo lectura.' }
            "Cerrado $method"
            if ($previous -and $previous.Windows2.Count -and $previous.FullName -ine $path) { [void]$previous.Activate() }
        }
    }
}
if ($results.Classic.Count -ne 219 -or $results.Hybrid.Count -ne 219) { throw 'Cantidad distinta de filas.' }
$diff=@(0..218 | Where-Object { $results.Classic[$_] -cne $results.Hybrid[$_] })
"Diferencias al reabrir: $($diff.Count)"
foreach ($i in ($diff | Select-Object -First 3)) { $results.Classic[$i]; $results.Hybrid[$i] }
if ($diff.Count) { throw 'Las dos exportaciones difieren.' }
