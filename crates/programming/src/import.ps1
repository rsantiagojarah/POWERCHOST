function Get-WorkDays($app, $project, $task, $code) {
    if ($task.Manual -or $task.Summary -or (-not $task.Active)) {
        throw "La partida $code debe ser una tarea activa programada automáticamente y sin subtareas."
    }
    if ($task.SplitParts.Count -gt 1) {
        throw "La partida $code está dividida. No se pueden comprobar sus minutos por día."
    }
    $start = $task.Start
    $finish = $task.Finish
    if ($start -isnot [datetime] -or $finish -isnot [datetime] -or
        $null -eq $task.Duration -or $finish -lt $start) {
        throw "Las fechas o la duración de la partida $code son inválidas."
    }
    $duration = [long]$task.Duration
    if ($duration -lt 0) {
        throw "La duración de la partida $code es inválida."
    }

    $calendar = $project.Calendar
    $calendarName = [string]$task.Calendar
    $hasOwnCalendar = $calendarName -notin @('', 'None', 'Ninguno', '(None)', '(Ninguno)')
    if ($hasOwnCalendar) {
        $calendar = $project.BaseCalendars.Item($calendarName)
    }
    if ($task.Assignments.Count -gt 0 -and ((-not $hasOwnCalendar) -or (-not $task.IgnoreResourceCalendar))) {
        throw "La partida $code depende de calendarios de recursos. Usa un calendario de tarea que los ignore para verificar los minutos por día."
    }

    $day = $start.Date
    $total = 0L
    $days = [Collections.Generic.List[object]]::new()
    while ($day -lt $finish) {
        $nextDay = $day.AddDays(1)
        $from = if ($day -lt $start) { $start } else { $day }
        $to = if ($nextDay -gt $finish) { $finish } else { $nextDay }
        $minutes = [long](Invoke-ProjectApp $app 'DateDifference' 'InvokeMethod' @($from, $to, $calendar))
        if ($minutes -lt 0 -or $minutes -gt 1440) {
            throw "Project devolvió minutos laborables inválidos en la partida $code."
        }
        if ($minutes -gt 0) {
            $days.Add(@{ date = $day.ToString('yyyy-MM-dd', $invariant); minutes = $minutes })
            $total += $minutes
        }
        $day = $nextDay
    }
    if ($total -ne $duration) {
        throw "Los minutos por calendario no coinciden con la duración de la partida $code. Revisa el calendario y la unidad de duración en Project."
    }
    return @{
        marker = [string]$task.Text30
        start = $start.ToString('yyyy-MM-dd', $invariant)
        finish = $finish.ToString('yyyy-MM-dd', $invariant)
        duration_minutes = $duration
        days = $days.ToArray()
    }
}

function Read-Project($request, [bool]$recover) {
    $app = $script:exportApp
    $project = $script:exportProject
    if ($recover) {
        try {
            $app = [Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application')
            $project = Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
        } catch {
            throw 'Activa el documento exportado en Microsoft Project y cambia el foco a PowerChost. Si Project no está disponible, vuelve a exportar.'
        }
    }
    if ($null -eq $project -or $project.Windows2.Count -eq 0) {
        throw 'El documento exportado está cerrado. Ábrelo en Project y vuelve a exportar si necesitas una nueva programación.'
    }
    if ([string]$project.ProjectSummaryTask.Text30 -cne [string]$request.document_marker) {
        throw 'El documento de Project no corresponde a la última exportación de este presupuesto.'
    }

    $expected = [Collections.Generic.Dictionary[string, string]]::new([StringComparer]::Ordinal)
    foreach ($row in $request.expected) {
        $expected.Add([string]$row.marker, [string]$row.code)
    }
    $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    $tasks = [Collections.Generic.List[object]]::new()
    foreach ($task in $project.Tasks) {
        if ($null -eq $task) { continue }
        $marker = [string]$task.Text30
        if (-not $marker.StartsWith([string]$request.marker_prefix, [StringComparison]::Ordinal)) { continue }
        if (-not $expected.ContainsKey($marker)) {
            throw 'El documento de Project contiene una tarea identificada de otro presupuesto, otra exportación o que ya no existe.'
        }
        if (-not $seen.Add($marker)) {
            throw "La partida $($expected[$marker]) está duplicada en el documento de Project."
        }
        $tasks.Add((Get-WorkDays $app $project $task $expected[$marker]))
    }

    return @{ tasks = $tasks.ToArray() }
}
