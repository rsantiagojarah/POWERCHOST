# Real export entry point. No writes to an existing project or budget.
[CmdletBinding()]
param([string]$Reference=(Join-Path ([Environment]::GetFolderPath('Desktop')) 'ejemplo.xml'))
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
if ((git -C $root branch --show-current) -cne 'pruebas/exportacion-project') { throw 'Solo para la rama de pruebas.' }
. "$PSScriptRoot/fixture.ps1"
$token=[guid]::NewGuid().ToString('N')
$folder=[IO.Directory]::CreateDirectory("$root/target/project-lab/$token").FullName
$request=New-Request $Reference $token
$request.template_path=Join-Path $folder 'POWERCHOST.mpp'
Copy-Item -LiteralPath "$root/crates/programming/assets/POWERCHOST.mpp" -Destination $request.template_path
foreach ($name in 'project_xml','bulk','export','import','update','session') {
    $body=[IO.File]::ReadAllText("$root/crates/programming/src/$name.ps1")
    if ($name -eq 'session') { $body=$body.Substring(0,$body.IndexOf('while (')) }
    . ([ScriptBlock]::Create($body))
}
# Do not allow fallback to turn a failed bulk check into a passing test.
function Populate-Project { throw 'Se intento el respaldo clasico.' }
$app=[Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application')
$before=Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
"Control $token"
try {
    $sw=[Diagnostics.Stopwatch]::StartNew()
    Export-Project $request
    $sw.Stop()
    $project=$script:exportProject
    "Exportacion integrada $($sw.ElapsedMilliseconds) ms, $($project.Tasks.Count) filas"
    Assert-ExportTarget $app $project $request
    $read=Read-Project $request $false
    $planned=Get-PlannedChanges $project $request
    $widths=($project.TaskTables.Item($project.CurrentTable).TableFields | ForEach-Object { $_.Width }) -join ','
    "Partidas $($read.tasks.Count), inicio $($read.project_start), fin $($read.project_finish), cambios $($planned.Count), anchos $widths"
    if ($planned.Count -or $read.tasks.Count -ne 167 -or $widths -ne '6,0,10,0,24,10,11,13,13,15,17,22') { throw 'Error de lectura' }
    $tasks=$project.Tasks
    foreach ($row in $request.rows) {
        $t=$tasks.Item($row.id)
        $ref=$request.reference[$row.id]
        if ($t.Name -cne $row.name -or $t.OutlineLevel -ne $row.depth -or [string]$t.Text1 -cne $row.code -or
            $t.Milestone -ne ($ref.Milestone -eq '1') -or $t.Summary -ne ($ref.Summary -eq '1') -or
            [decimal]$t.Cost -ne [decimal]$ref.Cost/100 -or $t.Duration -ne [Xml.XmlConvert]::ToTimeSpan($ref.Duration).TotalMinutes -or
            ($row.marker -and $t.Text30 -cne $row.marker)) { throw "Diferencia en $($row.id)" }
    }
    $row=@($request.rows | Where-Object code -eq '01.02.02')[0]
    if (!$row.marker -or $row.duration_minutes -ne 25440) { throw 'Falta el caso de 53 jornadas.' }
    foreach ($minutes in 8640,25440) {
        $row.duration_minutes=$minutes
        Update-Project $request $false
        $read=Read-Project $request $false
        $matches=@($read.tasks | Where-Object marker -ceq $row.marker)
        if ($matches.Count -ne 1 -or $matches[0].duration_minutes -ne $minutes) { throw 'Error de sincronizacion.' }
        "01.02.02: $($minutes/480) jornadas"
    }
    'Comparacion y sincronizacion correctas'
} finally {
    $current=Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
    if ($current -and !$current.Path -and $current.ProjectSummaryTask.Text30 -ceq $request.document_marker -and
        $current.FullName -cne $before.FullName) {
        if (!$app.FileCloseEx(0)) { throw 'No se pudo cerrar el control.' }
        "Cerrado control $token"
        if ($before -and $before.Windows2.Count) { [void]$before.Activate() }
    }
}
