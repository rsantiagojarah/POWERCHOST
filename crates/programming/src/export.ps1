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

    $project = $projects.Add()
    [void](Invoke-ProjectApp $app 'Visible' 'SetProperty' @($true))
    $project.HoursPerDay = [double]::Parse($request.hours_per_day, [Globalization.CultureInfo]::InvariantCulture)
    $summary = $project.ProjectSummaryTask
    $summary.Text30 = [string]$request.document_marker
    if ([string]$summary.Text30 -cne [string]$request.document_marker) {
        throw 'Project no conservó el identificador de la exportación en la tarea de resumen.'
    }
    foreach ($row in $request.rows) {
        $task = $project.Tasks.Add([string]$row.name)
        $task.Manual = $false
        $task.OutlineLevel = [int]$row.depth
        if ([int]$task.OutlineLevel -ne [int]$row.depth) {
            throw "Project no conservó el nivel de esquema de «$($row.name)»."
        }
        $task.Text1 = [string]$row.code
        if ($null -ne $row.duration_minutes) {
            $task.Duration = [int]$row.duration_minutes
        }
        if ($null -ne $row.marker) {
            $task.Text30 = [string]$row.marker
            if ([string]$task.Text30 -cne [string]$row.marker) {
                throw "No se pudo conservar Texto30 en la partida $($row.code)."
            }
        }
    }

    [void]$project.Activate()
    $script:exportApp = $app
    $script:exportProject = $project
}
