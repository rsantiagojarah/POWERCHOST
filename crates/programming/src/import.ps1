function Assert-SchedulableTask($task, $code) {
    if ($task.Manual -or $task.Summary -or (-not $task.Active)) {
        throw "La partida $code debe ser una tarea activa programada automáticamente y sin subtareas."
    }
    if ($task.SplitParts.Count -gt 1) {
        throw "La partida $code está dividida. No se pueden comprobar sus minutos por día."
    }
}

function Test-OrdinaryCalendar($project, $calendar, [string]$name) {
    try {
        $enterprise = $calendar.Enterprise
        $exceptions = $calendar.Exceptions
        $weeks = $calendar.WorkWeeks
        if ($enterprise -isnot [bool] -or $enterprise -or $null -eq $exceptions -or
            $null -eq $weeks -or $exceptions.Count -ne 0 -or $weeks.Count -ne 0) {
            return $false
        }
        # Explicit task calendars come from BaseCalendars. Confirm the default is a base calendar too.
        if ($name -eq '') {
            $id = [string]$calendar.Guid
            if ($id -eq '') { return $false }
            $base = $project.BaseCalendars.Item([string]$calendar.Name)
            return $id -ceq [string]$base.Guid
        }
        return $true
    } catch {
        return $false
    }
}

function Get-ReadCalendar($project, $calendars, [string]$name) {
    if (-not $calendars.ContainsKey($name)) {
        $calendar = if ($name -eq '') { $project.Calendar } else { $project.BaseCalendars.Item($name) }
        $weekdays = if (Test-OrdinaryCalendar $project $calendar $name) { ,([long[]](@(-1) * 7)) }
        $calendars.Add($name, @{
            calendar = $calendar
            intervals = [Collections.Generic.Dictionary[ValueTuple[long, long], object]]::new()
            exact = [Collections.Generic.Dictionary[ValueTuple[long, long], long]]::new()
            weekdays = $weekdays
        })
    }
    return $calendars[$name]
}

function Get-CalendarMinutes($app, $calendar, [datetime]$from, [datetime]$to, $code) {
    $value = Invoke-ProjectApp $app 'DateDifference' 'InvokeMethod' @($from, $to, $calendar)
    if ($null -eq $value -or [decimal]$value -lt 0 -or [decimal]$value -gt 1440) {
        throw "Project devolvió minutos laborables inválidos en la partida $code."
    }
    return [long]$value
}

function Get-WorkDays($app, $project, $calendars, $binding, $bounds, [bool]$checkAssignments) {
    $task = $binding.task
    $code = $binding.row.code
    Assert-SchedulableTask $task $code
    $start = $task.Start
    $finish = $task.Finish
    $rawDuration = $task.Duration
    if ($start -isnot [datetime] -or $finish -isnot [datetime] -or
        $null -eq $rawDuration -or $finish -lt $start) {
        throw "Las fechas o la duración de la partida $code son inválidas."
    }
    $duration = [long]$rawDuration
    if ($duration -lt 0) {
        throw "La duración de la partida $code es inválida."
    }

    $calendarName = [string]$task.Calendar
    $hasOwnCalendar = $calendarName -notin @('', 'None', 'Ninguno', '(None)', '(Ninguno)')
    if ($checkAssignments -and $task.Assignments.Count -gt 0 -and
        ((-not $hasOwnCalendar) -or (-not $task.IgnoreResourceCalendar))) {
        throw "La partida $code depende de calendarios de recursos. Usa un calendario de tarea que los ignore para verificar los minutos por día."
    }
    if (-not $hasOwnCalendar) { $calendarName = '' }
    $cache = Get-ReadCalendar $project $calendars $calendarName
    # Reuse only identical time spans on the same calendar in this read.
    # Task validation, identity and duration still belong to each row.
    $span = [ValueTuple[long, long]]::new($start.Ticks, $finish.Ticks)
    $interval = $null
    if (-not $cache.intervals.TryGetValue($span, [ref]$interval)) {
        $interval = Measure-WorkInterval $app $cache $start $finish $code
        $cache.intervals.Add($span, $interval)
    }
    if ($interval.total -ne $duration) {
        throw "Los minutos por calendario no coinciden con la duración de la partida $code. Revisa el calendario y la unidad de duración en Project."
    }
    # Only milestones outside the summary can extend its bounds. These tasks
    # are already validated as active, non-summary rows above.
    if (($bounds.start -isnot [datetime] -or $start -lt $bounds.start -or
         $bounds.finish -isnot [datetime] -or $finish -gt $bounds.finish) -and $task.Milestone) {
        if ($bounds.start -isnot [datetime] -or $start -lt $bounds.start) { $bounds.start = $start }
        if ($bounds.finish -isnot [datetime] -or $finish -gt $bounds.finish) { $bounds.finish = $finish }
    }
    return @{
        marker = $binding.marker
        start = $start.ToString('yyyy-MM-dd', $invariant)
        finish = $finish.ToString('yyyy-MM-dd', $invariant)
        duration_minutes = $duration
        days = $interval.days
    }
}

function Measure-WorkInterval($app, $cache, [datetime]$start, [datetime]$finish, $code) {
    $day = $start.Date
    $total = 0L
    $days = [Collections.Generic.List[object]]::new()
    while ($day -lt $finish) {
        $nextDay = $day.AddDays(1)
        $from = if ($day -lt $start) { $start } else { $day }
        $to = if ($nextDay -gt $finish) { $finish } else { $nextDay }
        if ($null -ne $cache.weekdays -and $from -eq $day -and $to -eq $nextDay) {
            $weekday = [int]$day.DayOfWeek
            if ($cache.weekdays[$weekday] -lt 0) {
                $cache.weekdays[$weekday] = Get-CalendarMinutes $app $cache.calendar $from $to $code
            }
            $minutes = $cache.weekdays[$weekday]
        } else {
            $key = [ValueTuple[long, long]]::new($from.Ticks, $to.Ticks)
            $minutes = 0L
            if (-not $cache.exact.TryGetValue($key, [ref]$minutes)) {
                $minutes = Get-CalendarMinutes $app $cache.calendar $from $to $code
                $cache.exact.Add($key, $minutes)
            }
        }
        if ($minutes -gt 0) {
            $days.Add(@{ date = $day.ToString('yyyy-MM-dd', $invariant); minutes = $minutes })
            $total += $minutes
        }
        $day = $nextDay
    }
    return @{ total = $total; days = $days.ToArray() }
}

function Get-LinkedProject($request, [bool]$recover) {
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
    $summary = $project.ProjectSummaryTask
    if ([string]$summary.Text30 -cne [string]$request.document_marker) {
        throw 'El documento de Project no corresponde a la última exportación de este presupuesto.'
    }
    return @{ app = $app; project = $project; summary = $summary }
}

function Get-ProjectTaskBindings($project, $rows, [string]$prefix, $bounds) {
    $expected = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::Ordinal)
    foreach ($row in $rows) {
        $expected.Add([string]$row.marker, $row)
    }
    $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    $tasks = [Collections.Generic.List[object]]::new()
    foreach ($task in $project.Tasks) {
        if ($null -eq $task) { continue }
        $marker = [string]$task.Text30
        $linked = $marker.StartsWith($prefix, [StringComparison]::Ordinal)
        if (-not $linked -and $null -ne $bounds -and $task.Milestone -and $task.Active -and -not $task.Summary) {
            $start = $task.Start
            $finish = $task.Finish
            if ($start -is [datetime] -and ($bounds.start -isnot [datetime] -or $start -lt $bounds.start)) {
                $bounds.start = $start
            }
            if ($finish -is [datetime] -and ($bounds.finish -isnot [datetime] -or $finish -gt $bounds.finish)) {
                $bounds.finish = $finish
            }
        }
        if (-not $linked) { continue }
        if (-not $expected.ContainsKey($marker)) {
            throw 'El documento de Project contiene una tarea identificada de otro presupuesto, otra exportación o que ya no existe.'
        }
        if (-not $seen.Add($marker)) {
            throw "La partida $($expected[$marker].code) está duplicada en el documento de Project."
        }
        $tasks.Add(@{ task = $task; row = $expected[$marker]; marker = $marker })
    }
    foreach ($row in $rows) {
        if (-not $seen.Contains([string]$row.marker)) {
            throw "Falta la partida $($row.code) en el documento de Project. Comprueba que conservó el campo Texto30."
        }
    }
    return ,$tasks.ToArray()
}

function Assert-ProjectWorkday($project, [string]$expectedHours) {
    $expected = [decimal]::Parse($expectedHours, $invariant)
    $actual = [decimal]$project.HoursPerDay
    if ($actual -le 0 -or [Math]::Abs($actual - $expected) -gt [decimal]0.00000001) {
        $hours = $actual.ToString($invariant)
        throw "La jornada de Project ($hours h/día) difiere de la del presupuesto ($expectedHours h/día). Iguala las horas por día antes de continuar."
    }
}

function Read-Project($request, [bool]$recover) {
    $linked = Get-LinkedProject $request $recover
    $project = $linked.project
    if ($null -ne $request.hours_per_day) { Assert-ProjectWorkday $project $request.hours_per_day }
    $summary = $linked.summary
    # Without resources there are no resource calendars to intersect. If the
    # pool cannot be inspected, retain the full per-task checks.
    $checkAssignments = $true
    try {
        $pool = $project.Resources
        if ($null -ne $pool) {
            $count = $pool.Count
            if ($count -is [int] -and $count -eq 0) { $checkAssignments = $false }
        }
    } catch {}
    $bounds = @{ start = $summary.Start; finish = $summary.Finish }
    $bindings = Get-ProjectTaskBindings $project $request.expected $request.marker_prefix $bounds
    $calendars = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::Ordinal)
    $tasks = [Collections.Generic.List[object]]::new()
    foreach ($binding in $bindings) {
        $tasks.Add((Get-WorkDays $linked.app $project $calendars $binding $bounds $checkAssignments))
    }

    $start = $bounds.start
    $finish = $bounds.finish
    $projectStart = if ($start -is [datetime]) { $start.ToString('yyyy-MM-dd', $invariant) }
    $projectFinish = if ($finish -is [datetime]) { $finish.ToString('yyyy-MM-dd', $invariant) }
    return @{
        tasks = $tasks.ToArray()
        project_start = $projectStart
        project_finish = $projectFinish
    }
}
