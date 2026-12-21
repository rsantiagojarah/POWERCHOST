function Assert-ActiveLinkedProject($app, $project) {
    $active = Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
    if ($null -eq $active -or [string]$active.FullName -cne [string]$project.FullName -or
        [string]$active.ProjectSummaryTask.Text30 -cne [string]$project.ProjectSummaryTask.Text30) {
        throw 'Activa el documento vinculado en Project antes de actualizarlo.'
    }
}

function Get-PlannedChanges($project, $request) {
    $rows = @($request.rows | Where-Object { $null -ne $_.marker })
    $bindings = Get-ProjectTaskBindings $project $rows $request.marker_prefix
    $ancestors = @{}
    $expectedPaths = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::Ordinal)
    foreach ($row in $request.rows) {
        $depth = [int]$row.depth
        if ($null -eq $row.marker) {
            $ancestors[$depth] = $row
        } else {
            $expectedPaths.Add([string]$row.marker, @((($depth - 1)..1) | ForEach-Object { $ancestors[$_] }))
        }
    }
    $changes = [Collections.Generic.List[object]]::new()
    foreach ($binding in $bindings) {
        $task = $binding.task
        $row = $binding.row
        Assert-SchedulableTask $task $row.code
        $validPath = [int]$task.OutlineLevel -eq [int]$row.depth
        $parent = $task.OutlineParent
        foreach ($ancestor in $expectedPaths[[string]$row.marker]) {
            if ($null -eq $parent -or -not $parent.Summary -or
                ([string]$ancestor.code -ne '' -and [string]$parent.Text1 -cne [string]$ancestor.code) -or
                ([int]$ancestor.depth -eq 2 -and [string]$parent.Name -cne [string]$ancestor.name)) {
                $validPath = $false
                break
            }
            if ([int]$ancestor.depth -gt 1) { $parent = $parent.OutlineParent }
        }
        if (-not $validPath) {
            throw "La partida $($row.code) cambió de jerarquía en Project. Revisa su ubicación antes de actualizar."
        }
        $minutes = [int]$row.duration_minutes
        $original = $task.Duration
        if ($null -eq $original -or $minutes -lt [decimal]$task.ActualDuration) {
            throw "La partida $($row.code) tiene una duración inválida o avances que superan la nueva duración."
        }
        if ([int]$original -ne $minutes) {
            $changes.Add(@{ task = $task; code = $row.code; minutes = $minutes; original = [int]$original })
        }
    }
    return ,$changes.ToArray()
}

function Undo-PlannedChanges($app, $project, [string]$label, $attempted) {
    try {
        Assert-ActiveLinkedProject $app $project
        $last = Invoke-ProjectApp $app 'GetUndoListItem' 'InvokeMethod' @(1)
        if ([string]$last -ceq $label -and (Invoke-ProjectApp $app 'Undo' 'InvokeMethod' @(1))) {
            return $true
        }
    } catch {}
    for ($index = $attempted.Count - 1; $index -ge 0; $index--) {
        $change = $attempted[$index]
        try {
            if ([int]$change.task.Duration -ne $change.original) { $change.task.Duration = $change.original }
        } catch {}
    }
    return $false
}

function Update-Project($request, [bool]$recover) {
    $linked = Get-LinkedProject $request $recover
    $app = $linked.app
    $project = $linked.project
    Assert-ProjectWorkday $project $request.hours_per_day
    $changes = Get-PlannedChanges $project $request
    Assert-ActiveLinkedProject $app $project
    if ($project.ReadOnly) { throw 'El documento de Project es de solo lectura.' }
    if ($changes.Count -eq 0) { return }
    $label = 'Actualizar programación PowerChost ' + [guid]::NewGuid().ToString('N').Substring(0, 8)
    $attempted = [Collections.Generic.List[object]]::new()
    [void](Invoke-ProjectApp $app 'OpenUndoTransaction' 'InvokeMethod' @($label))
    try {
        try {
            foreach ($change in $changes) {
                if ([int]$change.task.Duration -eq $change.minutes) { continue }
                $attempted.Add($change)
                $change.task.Duration = $change.minutes
                if ([int]$change.task.Duration -ne $change.minutes) {
                    throw "Project no conservó la duración de la partida $($change.code)."
                }
            }
        } finally {
            [void](Invoke-ProjectApp $app 'CloseUndoTransaction' 'InvokeMethod')
        }
    } catch {
        $message = $_.Exception.Message
        if (-not (Undo-PlannedChanges $app $project $label $attempted)) {
            throw "$message Verifica el documento. Project no confirmó la reversión completa."
        }
        throw $message
    }
}
