# Benchmark fixture for the approved 217-row schedule. No Office process required.
function New-Request([string]$path, [string]$token) {
    $xml = [xml]::new()
    $xml.XmlResolver = $null
    $xml.Load($path)
    $tasks = $xml.Project.Tasks.Task
    if ($tasks.Count -ne 218 -or $tasks[0].ID -ne '0' -or $xml.Project.MinutesPerDay -ne '480') {
        throw 'Se esperaba el caso de control de 217 filas y jornadas de ocho horas.'
    }
    $prefix = 'POWERCHOST:1:TASK:'
    $rows = @(foreach ($task in $tasks) {
        $id = [int]$task.ID
        if (!$id) { continue }
        $leaf = $task.Summary -eq '0' -and $task.Milestone -eq '0'
        $minutes = if ($task.Summary -eq '0') { [int][Xml.XmlConvert]::ToTimeSpan($task.Duration).TotalMinutes }
        $marker = if ($leaf) { $prefix + '["lab","' + $token + '","' + $id + '"]' }
        $code = [string]($task.ExtendedAttribute | Where-Object FieldID -eq '188743731').Value
        $name = if ($id -eq 1) { 'POWERCHOST - LAB ' + $token } else { [string]$task.Name }
        [pscustomobject]@{
            id = $id; depth = [int]$task.OutlineLevel; name = $name; code = $code
            marker = $marker; duration_minutes = $minutes
            partial = ([decimal]$task.FixedCost / 100).ToString([Globalization.CultureInfo]::InvariantCulture)
        }
    })
    $items = @($rows | Where-Object marker)
    if ($items.Count -ne 167) { throw 'Se esperaban 167 partidas.' }
    return @{
        rows=$rows; expected=$items; marker_prefix=$prefix; hours_per_day='8'
        document_marker=('POWERCHOST:1:DOC:["lab","' + $token + '"]')
        currency='PEN'; format_bars=$true; project_name=$rows[0].name; location=''
        start=[datetime]$xml.Project.StartDate; reference=$tasks
    }
}

function New-ScheduleXml($request, [string]$destination, [switch]$DeferNames) {
    $settings = [Xml.XmlWriterSettings]::new()
    $settings.Encoding = [Text.UTF8Encoding]::new($false)
    $stream = [IO.File]::Open($destination, 'CreateNew', 'Write', 'None')
    $w = [Xml.XmlWriter]::Create($stream, $settings)
    try {
        $w.WriteStartElement('Project','http://schemas.microsoft.com/project')
        $w.WriteElementString('SaveVersion','14')
        $w.WriteElementString('Name',$request.project_name)
        $w.WriteElementString('ScheduleFromStart','1')
        $w.WriteElementString('StartDate',$request.start.ToString('s'))
        $w.WriteElementString('CurrencyCode',$request.currency)
        $w.WriteElementString('MinutesPerDay','480')
        $w.WriteElementString('MinutesPerWeek','2400')
        $w.WriteElementString('DaysPerMonth','20')
        $w.WriteElementString('NewTasksAreManual','0')
        $w.WriteStartElement('ExtendedAttributes')
        foreach ($index in 1,30) {
            $w.WriteStartElement('ExtendedAttribute')
            $w.WriteElementString('FieldID',@{1='188743731';30='188744016'}[$index])
            $w.WriteElementString('FieldName',"Texto$index")
            $w.WriteEndElement()
        }
        $w.WriteEndElement()
        $w.WriteStartElement('Tasks')
        foreach ($r in $request.rows) {
            $w.WriteStartElement('Task')
            $w.WriteElementString('UID',[string]$r.id)
            $w.WriteElementString('ID',[string]$r.id)
            # Use short placeholders until the final font is applied, as in Populate-Project.
            $label=if ($DeferNames -and $r.depth -gt 2 -and $r.code) { $r.code } else { $r.name }
            $w.WriteElementString('Name',$label)
            $w.WriteElementString('Active','1')
            $w.WriteElementString('Manual','0')
            $w.WriteElementString('Type','0')
            $w.WriteElementString('OutlineLevel',[string]$r.depth)
            if ($null -ne $r.duration_minutes) {
                # Project's XML reader drops day components in ISO durations. Keep all hours.
                $w.WriteElementString('Duration',('PT{0}H{1}M0S' -f [math]::Floor($r.duration_minutes/60),($r.duration_minutes%60)))
                $w.WriteElementString('DurationFormat','7')
            }
            $w.WriteElementString('Estimated','0')
            $w.WriteElementString('Milestone',[string][int]($r.duration_minutes -eq 0))
            $w.WriteElementString('Summary',[string][int]($null -eq $r.duration_minutes))
            if ($r.marker) {
                $w.WriteElementString('FixedCost',[string][long]([decimal]$r.partial * 100))
            }
            foreach ($f in @(@('188743731',$r.code),@('188744016',$r.marker))) {
                if (!$f[1]) { continue }
                $w.WriteStartElement('ExtendedAttribute')
                $w.WriteElementString('FieldID',$f[0])
                $w.WriteElementString('Value',$f[1])
                $w.WriteEndElement()
            }
            $w.WriteEndElement()
        }
        $w.WriteEndElement()
        $w.WriteEndElement()
    } finally {
        $w.Dispose()
        $stream.Dispose()
    }
}
