function Initialize-ProjectXml {
    if ('PowerChost.ProjectImport' -as [type]) { return }
    # Named optional arguments avoid the ambiguous COM overload in Windows PowerShell.
    $assembly = Get-ChildItem "$env:windir/assembly/GAC_MSIL/Microsoft.Office.Interop.MSProject" -Recurse -Filter 'Microsoft.Office.Interop.MSProject.dll' |
        Select-Object -First 1 -ExpandProperty FullName
    if (!$assembly) { throw 'No se encontró la interfaz de Project.' }
    Add-Type -ReferencedAssemblies $assembly -TypeDefinition @'
using Project = Microsoft.Office.Interop.MSProject;
namespace PowerChost {
    public static class ProjectImport {
        public static bool Append(object instance, string file) {
            var app = (Project._MSProject)instance;
            return app.FileOpenEx(Name: file, Merge: 3, FormatID: "MSProject.XML");
        }
    }
}
'@
}

function Import-ProjectXml($app, $file) {
    return [PowerChost.ProjectImport]::Append($app, $file)
}

function Assert-ExportTarget($app, $project, $plan) {
    Assert-ActiveLinkedProject $app $project
    if ($project.Path -or [string]$project.ProjectSummaryTask.Text30 -cne $plan.document_marker) {
        throw 'El documento de destino cambió durante la exportación a Project.'
    }
}

function Add-ProjectXml($app, $project, $plan, $file) {
    Assert-ExportTarget $app $project $plan
    if ($project.Tasks.Count -or $project.Resources.Count) { throw 'El documento de destino ya contiene datos.' }
    # pjAppend acts on the active document. Never retry on a partial import.
    try { $ok = Import-ProjectXml $app $file } catch { $ok = $false }
    Assert-ExportTarget $app $project $plan
    $count = $project.Tasks.Count
    if ($count -eq 0 -and $project.Resources.Count -eq 0) { return $false }
    if (!$ok -or $count -ne $plan.rows.Count -or $project.Resources.Count -ne 0) {
        throw 'La importación al documento de Project quedó incompleta. No se volvieron a insertar las partidas.'
    }
    return $true
}

function Populate-ProjectInBulk($app, $project, $plan, $names) {
    if (!$plan.format_bars -or !$plan.template_path) { return $false }
    # Rust owns this per-request temporary directory and removes it on return.
    $path = [IO.Path]::ChangeExtension([string]$plan.template_path, '.xml')
    try {
        Write-ProjectXml $plan $path $project.ProjectStart
        Initialize-ProjectXml
    } catch {
        # No change to the destination yet. Keep the original export for Office
        # installations without the interop assembly or unrepresentable data.
        return $false
    }
    if (!(Add-ProjectXml $app $project $plan $path)) { return $false }
    Assert-ProjectWorkday $project $plan.hours_per_day
    $tasks = $project.Tasks
    $last = $tasks.Item($plan.rows.Count)
    $subBudgets = [Collections.Generic.List[object]]::new()
    $index = 0
    foreach ($row in $plan.rows) {
        $index++
        $task = $tasks.Item($index)
        if ($task.OutlineLevel -ne $row.depth) { throw "Nivel de esquema incorrecto en la fila $index." }
        if ([string]$task.Text1 -cne [string]$row.code) { throw "Código incorrecto en la fila $index." }
        $key = [string]$task.Text30
        if (($row.marker -and $key -cne $row.marker) -or
            (!$row.marker -and $key.StartsWith($plan.marker_prefix, [StringComparison]::Ordinal))) {
            throw "Identificador incorrecto en la fila $index."
        }
        if ($task.Manual) { throw "Programación manual inesperada en la fila $index." }
        if ($task.Summary -ne ($null -eq $row.duration_minutes)) { throw "Tipo de resumen incorrecto en la fila $index." }
        if ($row.depth -gt 2 -and $row.code) {
            $names.Add(@{ task = $task; name = [string]$row.name })
        }
        if ($row.marker -and [decimal]$task.FixedCost -ne [decimal]::Parse($row.partial, $invariant)) {
            throw "Project no conservó el costo de la partida $($row.code)."
        }
        if ($null -eq $row.duration_minutes) {
            if ($row.depth -eq 2) { $subBudgets.Add($task) }
            continue
        }
        # XML can deliver zero minutes without setting the milestone flag.
        if ($row.duration_minutes -eq 0 -and !$task.Milestone) { $task.Milestone = $true }
        if ($task.Duration -ne $row.duration_minutes -or $task.Milestone -ne ($row.duration_minutes -eq 0)) {
            throw "Project no conservó la duración o el hito de la fila $index."
        }
    }
    foreach ($sub in $subBudgets) { [void]$last.LinkPredecessors($sub, 0) }
    return $true
}
