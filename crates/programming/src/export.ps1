function Export-Project($request) {
    $app = $null
    $projects = $null
    try {
        $app = [Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application')
        $projects = Invoke-ProjectApp $app 'Projects' 'GetProperty'
    } catch {}
    if ($null -eq $projects) {
        try {
            $app = New-Object -ComObject MSProject.Application
            $projects = Invoke-ProjectApp $app 'Projects' 'GetProperty'
        } catch {
            $cause = $_.Exception.GetBaseException()
            $diagnostic = '0x{0:X8}: {1}' -f $cause.HResult, $cause.Message
            throw "No se pudo iniciar Microsoft Project de escritorio. Abre Project e intenta de nuevo. ($diagnostic)"
        }
    }

    if ($null -eq $projects) {
        throw 'Microsoft Project no devolvió su colección de documentos. Abre Project y vuelve a exportar.'
    }

    if ($request.format_bars) {
        $project = $projects.Add($false, [string]$request.template_path, $false)
    } else {
        $project = $projects.Add()
    }
    if ($project.Tasks.Count -ne 0 -or $project.Resources.Count -ne 0 -or $project.Path) {
        throw 'Project no creó un documento nuevo y vacío a partir de la plantilla.'
    }
    [void](Invoke-ProjectApp $app 'Visible' 'SetProperty' @($true))
    # Never inherit a fixed start date from the example.
    if ($request.format_bars -and $project.ProjectStart.Date -ne [datetime]::Today) {
        $project.ProjectStart = [datetime]::Today.AddHours(9)
    }
    $names = [Collections.Generic.List[object]]::new()
    try {
        Initialize-ProjectDocument $project $request
        $bulk = Populate-ProjectInBulk $app $project $request $names
        if (!$bulk) {
            Assert-ExportTarget $app $project $request
            if ($project.Tasks.Count -or $project.Resources.Count) {
                throw 'El documento de Project ya contiene datos. Se canceló la carga para evitar duplicados.'
            }
            Populate-Project $project $request $names
        }
        [void]$project.Activate()
        Assert-ActiveLinkedProject $app $project
        if (-not (Invoke-ProjectApp $app 'CalculateProject' 'InvokeMethod')) {
            throw 'Project no pudo calcular las fechas del cronograma exportado.'
        }
        if ($request.format_bars) { Set-ConstructionView $app $project $request }
    } finally {
        # Let Project wrap names at their final font size without changing
        # the view's global text styles, which would resize the columns.
        foreach ($entry in $names) { $entry.task.Name = $entry.name }
    }
    $script:exportApp = $app
    $script:exportProject = $project
}

function Initialize-ProjectDocument($project, $request) {
    if ($request.currency -and $project.CurrencyCode -ne $request.currency) {
        $project.CurrencyCode = [string]$request.currency
    }
    $project.HoursPerDay = [double]::Parse($request.hours_per_day, [Globalization.CultureInfo]::InvariantCulture)
    $summary = $project.ProjectSummaryTask
    $summary.Text30 = [string]$request.document_marker
    if ([string]$summary.Text30 -cne [string]$request.document_marker) {
        throw 'Project no conservó el identificador de la exportación en la tarea de resumen.'
    }
    Assert-ProjectWorkday $project $request.hours_per_day
}

function Populate-Project($project, $request, $names) {
    $tasks = $project.Tasks
    $subBudgets = [Collections.Generic.List[object]]::new()
    foreach ($row in $request.rows) {
        if ($request.format_bars -and $row.depth -gt 2 -and $row.code) {
            $task = $tasks.Add([string]$row.code)
            $names.Add(@{ task = $task; name = [string]$row.name })
        } else {
            $task = $tasks.Add([string]$row.name)
        }
        # Even assigning the current value can trigger scheduling and redraw.
        if ($task.Manual) { $task.Manual = $false }
        if ([int]$task.OutlineLevel -ne [int]$row.depth) {
            $task.OutlineLevel = [int]$row.depth
            if ([int]$task.OutlineLevel -ne [int]$row.depth) {
                throw "Project no conservó el nivel de esquema de «$($row.name)»."
            }
        }
        if ($row.code) { $task.Text1 = [string]$row.code }
        if ($null -ne $row.duration_minutes) {
            $minutes = [int]$row.duration_minutes
            if ($task.Duration -ne $minutes) { $task.Duration = $minutes }
            if ($task.Estimated) { $task.Estimated = $false }
        } elseif ($row.depth -eq 2) {
            $subBudgets.Add($task)
        }
        if ($null -ne $row.marker) {
            $task.FixedCost = [double]::Parse([string]$row.partial, [Globalization.CultureInfo]::InvariantCulture)
            $task.Text30 = [string]$row.marker
            if ([string]$task.Text30 -cne [string]$row.marker) {
                throw "No se pudo conservar Texto30 en la partida $($row.code)."
            }
        }
    }
    # The last row is the finish milestone. Finish-to-finish links leave the activities independent.
    foreach ($subBudget in $subBudgets) {
        [void]$task.LinkPredecessors($subBudget, 0)
    }
}

function Assert-FormattingDocument($app, $document) {
    $active = Invoke-ProjectApp $app 'ActiveProject' 'GetProperty'
    if ([string]$active.FullName -cne $document) {
        throw 'Cambió el documento activo. Se interrumpió el formato de Project.'
    }
}

# Font overrides belong to the individual task cells, unlike Gantt bar styles,
# the timescale, calendar-day formula and table, which live in the MPP view.
function Set-ConstructionView($app, $project, $request) {
    Assert-ActiveLinkedProject $app $project
    $name = $app.FieldConstantToFieldName(188743694)
    $item = $app.FieldConstantToFieldName(188743731)
    $work = ([string]$request.project_name).Replace('&', '&&')
    $place = ([string]$request.location).Replace('&', '&&')
    $header = "`n`n`nObra: $work`nUbicacion: $place"
    if (-not $app.FilePageSetupHeader($project.CurrentView, 0, $header)) {
        throw 'Project no pudo aplicar el encabezado de obra.'
    }
    $rows = $request.rows
    $document = [string]$project.FullName
    if (-not $app.SelectRow(2, $false, ($rows.Count - 2)) -or
        -not $app.FontEx('Arial Narrow', 8, $false, $false, $false)) {
        throw 'Project no pudo aplicar la fuente de las partidas.'
    }
    # Select all summary rows for bold, then only the name cells for each
    # level. One FontEx per style avoids reformatting the Gantt for every title.
    $groups = @{}
    foreach ($style in 'bold', 'budget', 'chapter', 'detail') {
        $groups[$style] = [Collections.Generic.List[int]]::new()
    }
    for ($i = 2; $i -lt $rows.Count - 1; $i++) {
        $row = $rows[$i]
        if ($null -ne $row.marker) { continue }
        $groups.bold.Add($i + 1)
        if ($row.depth -eq 2) { $groups.budget.Add($i + 1) }
        elseif ($row.depth -eq 3) { $groups.chapter.Add($i + 1) }
        elseif ($row.depth -gt 4) { $groups.detail.Add($i + 1) }
    }
    foreach ($style in 'bold', 'budget', 'chapter', 'detail') {
        $add = $false
        foreach ($id in $groups[$style]) {
            Assert-FormattingDocument $app $document
            $ok = if ($style -eq 'bold') {
                $app.SelectRow($id, $false, 0, $false, $add)
            } else {
                $app.SelectTaskField($id, $name, $false, 0, 0, $false, $add)
            }
            if (-not $ok) { throw "No se pudo seleccionar el título de la fila $id." }
            $add = $true
        }
        if (-not $add) { continue }
        Assert-FormattingDocument $app $document
        $ok = if ($style -eq 'budget') {
            $app.FontEx('Times New Roman', 14, $true, $true, $false)
        } else {
            $app.FontEx('Arial Narrow', 8, $true, ($style -eq 'detail'), ($style -eq 'chapter'))
        }
        if (-not $ok) { throw 'Project no pudo aplicar el formato de los títulos.' }
    }
    Assert-ActiveLinkedProject $app $project
    if (-not $app.SelectRow(1, $false) -or
        -not $app.FontEx('Calibri', 11, $true, $false, $false) -or
        -not $app.SelectTaskField(1, $item, $false)) {
        throw 'No se pudo aplicar el formato del resumen general.'
    }
}
