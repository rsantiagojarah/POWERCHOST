[CmdletBinding()]
param(
    [ValidateSet('Xml','Hybrid','Classic')][string]$Method='Xml',
    [string]$Reference=(Join-Path ([Environment]::GetFolderPath('Desktop')) 'ejemplo.xml')
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$branch=git -C $root branch --show-current
if ($branch -cne 'pruebas/exportacion-project') { throw 'Ejecutar desde la rama de pruebas.' }
. "$PSScriptRoot/fixture.ps1"
$token=[guid]::NewGuid().ToString('N')
$folder=[IO.Directory]::CreateDirectory("$root/target/project-lab/$token").FullName
$request=New-Request $Reference $token
$request.template_path=(Resolve-Path "$root/crates/programming/assets/POWERCHOST.mpp").Path
$path=Join-Path $folder 'schedule.xml'
$outPath=Join-Path $folder ("POWERCHOST-"+$Method+"-"+$token+".mpp")
$sw=[Diagnostics.Stopwatch]::StartNew()
New-ScheduleXml $request $path -DeferNames:($Method -eq 'Hybrid')
$ms=$sw.ElapsedMilliseconds
$check=[xml]::new()
$check.Load($path)
$rows=$check.Project.Tasks.Task
if ($rows.Count -ne 217 -or $rows[5].FixedCost -ne 162954 -or
    $rows[5].Duration -ne 'PT16H0M0S' -or $rows[5].ExtendedAttribute[1].Value -cne $request.rows[5].marker) {
    throw 'Error al generar XML'
}
"XML: $ms ms, $($rows.Count) filas, $($request.expected.Count) partidas. $path"
if ($Method -eq 'Xml') { return }
$setup=[Diagnostics.Stopwatch]::StartNew()
if ($Method -eq 'Hybrid') {
    $pia=Get-ChildItem "$env:windir/assembly/GAC_MSIL/Microsoft.Office.Interop.MSProject" -Recurse -Filter '*.dll' |
        Select-Object -First 1 -ExpandProperty FullName
    Add-Type -ReferencedAssemblies $pia -TypeDefinition @'
using Project = Microsoft.Office.Interop.MSProject;
public static class ProjectImport {
    public static bool Append(object instance, string file) {
        var app = (Project._MSProject)instance;
        return app.FileOpenEx(Name: file, Merge: 3, FormatID: "MSProject.XML");
    }
}
'@
}
foreach ($name in 'project_xml','bulk','export','import','update','session') {
    $scriptBody=[IO.File]::ReadAllText("$root/crates/programming/src/$name.ps1")
    if ($name -eq 'session') { $scriptBody=$scriptBody.Substring(0,$scriptBody.IndexOf('while (')) }
    . ([ScriptBlock]::Create($scriptBody))
}
$app=[Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application')
$projects=Invoke-ProjectApp $app 'Projects' 'GetProperty'
$previous=Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
$setup.Stop()
"Preparacion del puente y conexion a Project $($setup.ElapsedMilliseconds) ms"
$project=$null
try {
    $sw.Restart()
    $project=$projects.Add($false,[string]$request.template_path,$false)
    if ($project.Path -or $project.Tasks.Count -or $project.Resources.Count -or
        $previous.FullName -ceq $project.FullName) { throw 'Se requiere una copia nueva y vacia.' }
    $docName=$project.FullName
    $project.ProjectSummaryTask.Text30=$request.document_marker
    $project.ProjectStart=$request.start
    Assert-ActiveLinkedProject $app $project
    "Plantilla $docName en $($sw.ElapsedMilliseconds) ms"
    $names=[Collections.Generic.List[object]]::new()
    if ($Method -eq 'Hybrid') {
        $ok=[ProjectImport]::Append($app,$path)
        "FileOpenEx $ok, $($project.Tasks.Count) filas en $($sw.ElapsedMilliseconds) ms"
        Assert-ActiveLinkedProject $app $project
        if (!$ok -or $project.Tasks.Count -ne 217) { throw 'No se agregaron todas las filas.' }
        $first=$project.Tasks.Item(6)
        "Cartel: $($first.Name) $($first.Text1) / $($first.Text2) / $($first.FixedCost) / $($first.Duration) / $($first.OutlineLevel) / $($first.Text30)"
        $tasks=$project.Tasks
        $last=$tasks.Item($tasks.Count)
        foreach ($r in $request.rows) {
            if ($r.depth -gt 2 -and $r.code) {
                $names.Add(@{task=$tasks.Item($r.id);name=$r.name})
            }
            if ($null -ne $r.duration_minutes -and $r.duration_minutes -eq 0) {
                # Project can import zero minutes without marking the row as a milestone.
                $milestone=$tasks.Item($r.id)
                if (!$milestone.Milestone) { $milestone.Milestone=$true }
                if (!$milestone.Milestone) { throw 'Project no conservo el hito.' }
            }
            if ($r.depth -eq 2 -and $null -eq $r.duration_minutes) {
                [void]$last.LinkPredecessors($tasks.Item($r.id),0)
            }
        }
    } else {
        Initialize-ProjectDocument $project $request
        Populate-Project $project $request $names
    }
    Assert-ActiveLinkedProject $app $project
    if (!(Invoke-ProjectApp $app 'CalculateProject' 'InvokeMethod')) { throw 'Error de calculo.' }
    "Datos y calculo $($sw.ElapsedMilliseconds) ms"
    Set-ConstructionView $app $project $request
    foreach ($entry in $names) { $entry.task.Name=$entry.name }
    $sw.Stop()
    "Total con formato $($sw.ElapsedMilliseconds) ms"
    $script:exportApp=$app
    $script:exportProject=$project
    $read=Read-Project $request $false
    "Lectura $($read.tasks.Count) de 167, $($read.project_start) - $($read.project_finish)"
    $tasks=$project.Tasks
    $different=0
    foreach ($row in $request.rows) {
        $t=$tasks.Item($row.id)
        $ref=$request.reference[$row.id]
        if ($t.Name -cne $row.name -or $t.OutlineLevel -ne $row.depth -or [string]$t.Text1 -cne $row.code -or
            $t.Milestone -ne ($ref.Milestone -eq '1') -or $t.Summary -ne ($ref.Summary -eq '1') -or
            [decimal]$t.Cost -ne [decimal]$ref.Cost/100 -or $t.Duration -ne [Xml.XmlConvert]::ToTimeSpan($ref.Duration).TotalMinutes -or
            ($row.marker -and ($t.Text30 -cne $row.marker -or $t.Start -ne [datetime]$ref.Start -or $t.Finish -ne [datetime]$ref.Finish))) {
            $different++
            if ($different -lt 4) { "Diferente $($row.id), $($t.OutlineLevel) $($t.Duration) $($t.Cost) $($t.Start) $($t.Finish) codigo '$($t.Text1)' vs '$($row.code)' nombre igual $($t.Name -ceq $row.name) dur esperada $($ref.Duration)" }
        }
    }
    $widths=($project.TaskTables.Item($project.CurrentTable).TableFields | ForEach-Object {$_.Width}) -join ','
    "Anchos $widths. Diferencias $different"
    if ($different -or $widths -ne '6,0,10,0,24,10,11,13,13,15,17,22') { throw 'No coincide con la referencia.' }
    if ($read.tasks.Count -ne 167 -or $read.project_start -ne '2026-12-20' -or
        $read.project_finish -ne '2027-02-27' -or $tasks.Item(1).Text2 -notlike '70 *' -or
        $tasks.Item(217).Finish -ne $tasks.Item(3).Finish) { throw 'Fechas o vinculos incorrectos.' }
    Assert-ActiveLinkedProject $app $project
    if ($project.Path -or $project.FullName -cne $docName -or
        $project.ProjectSummaryTask.Text30 -cne $request.document_marker -or (Test-Path -LiteralPath $outPath)) {
        throw 'No es una copia nueva del control.'
    }
    $save=[Diagnostics.Stopwatch]::StartNew()
    if (!$app.FileSaveAs($outPath)) { throw 'No se pudo guardar el MPP.' }
    $save.Stop()
    if ($project.FullName -ine $outPath -or !(Test-Path -LiteralPath $outPath)) { throw 'Ruta de salida incorrecta.' }
    "MPP guardado $($save.ElapsedMilliseconds) ms. Tiempo plantilla + carga + formato + guardado $($sw.ElapsedMilliseconds + $save.ElapsedMilliseconds) ms"
} finally {
    if ($null -ne $project -and $docName -and $project.ProjectSummaryTask.Text30 -ceq $request.document_marker -and
        ((!$project.Path -and $project.FullName -ceq $docName) -or ($project.FullName -ieq $outPath -and $project.Saved))) {
        $active=Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
        if ($active.FullName -ceq $project.FullName -and $active.ProjectSummaryTask.Text30 -ceq $request.document_marker) {
            if (!$app.FileCloseEx(0)) { throw 'No se pudo cerrar el control temporal.' }
            "Cerrado control temporal $docName"
            if ($previous -and $previous.Windows2.Count) { [void]$previous.Activate() }
        }
    }
}
