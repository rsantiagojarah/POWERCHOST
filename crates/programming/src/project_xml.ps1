# Project XML is an intermediate payload only. The destination MPP supplies
# the working calendar, Gantt styles, views and custom calendar-day formula.
function Write-ProjectXml($plan, $file, [datetime]$start) {
    $day = [decimal]::Parse($plan.hours_per_day, $invariant) * 60
    if ($day -ne [math]::Truncate($day)) { throw 'La jornada requiere fracciones de minuto.' }
    $settings = [Xml.XmlWriterSettings]::new()
    $settings.Encoding = [Text.UTF8Encoding]::new($false)
    $stream = [IO.File]::Open($file, 'CreateNew', 'Write', 'None')
    try {
        $xml = [Xml.XmlWriter]::Create($stream, $settings)
        $xml.WriteStartElement('Project', 'http://schemas.microsoft.com/project')
        $xml.WriteElementString('SaveVersion', '14')
        $xml.WriteElementString('ScheduleFromStart', '1')
        $xml.WriteElementString('StartDate', $start.ToString('s', $invariant))
        if ($plan.currency) { $xml.WriteElementString('CurrencyCode', $plan.currency) }
        $xml.WriteElementString('MinutesPerDay', [string][int]$day)
        $xml.WriteElementString('NewTasksAreManual', '0')
        $fields = @{ 1 = '188743731'; 30 = '188744016' }
        $xml.WriteStartElement('ExtendedAttributes')
        foreach ($index in 1, 30) {
            $xml.WriteStartElement('ExtendedAttribute')
            $xml.WriteElementString('FieldID', $fields[$index])
            $xml.WriteElementString('FieldName', "Texto$index")
            $xml.WriteEndElement()
        }
        $xml.WriteEndElement()
        $xml.WriteStartElement('Tasks')
        $id = 0
        foreach ($row in $plan.rows) {
            $id++
            $xml.WriteStartElement('Task')
            $xml.WriteElementString('UID', [string]$id)
            $xml.WriteElementString('ID', [string]$id)
            # Apply final names after FontEx so Project wraps text at the right size.
            $label = if ($row.depth -gt 2 -and $row.code) { $row.code } else { $row.name }
            $xml.WriteElementString('Name', $label)
            $xml.WriteElementString('Active', '1')
            $xml.WriteElementString('Manual', '0')
            $xml.WriteElementString('Type', '0')
            $xml.WriteElementString('OutlineLevel', [string]$row.depth)
            $minutes = $row.duration_minutes
            if ($null -ne $minutes) {
                # Keep total hours: a day component can be lost by Project's XML reader.
                $duration = 'PT{0}H{1}M0S' -f [math]::Floor($minutes / 60), ($minutes % 60)
                $xml.WriteElementString('Duration', $duration)
                $xml.WriteElementString('DurationFormat', '7')
            }
            $xml.WriteElementString('Estimated', '0')
            $xml.WriteElementString('Milestone', [string][int]($minutes -eq 0))
            $xml.WriteElementString('Summary', [string][int]($null -eq $minutes))
            if ($row.marker) {
                $cost = [decimal]::Parse($row.partial, $invariant) * 100
                if ($cost -ne [math]::Truncate($cost)) { throw 'El costo requiere más de dos decimales.' }
                $xml.WriteElementString('FixedCost', [string][long]$cost)
            }
            foreach ($field in @(@($fields[1], $row.code), @($fields[30], $row.marker))) {
                if (!$field[1]) { continue }
                $xml.WriteStartElement('ExtendedAttribute')
                $xml.WriteElementString('FieldID', $field[0])
                $xml.WriteElementString('Value', $field[1])
                $xml.WriteEndElement()
            }
            $xml.WriteEndElement()
        }
        $xml.WriteEndElement()
        $xml.WriteEndElement()
    } finally {
        try { if ($xml) { $xml.Dispose() } } finally { $stream.Dispose() }
    }
}
