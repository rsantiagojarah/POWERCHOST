$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$invariant = [Globalization.CultureInfo]::InvariantCulture
$script:exportApp = $null
$script:exportProject = $null

# Some running Project instances expose these members through IDispatch only.
function Invoke-ProjectApp($app, [string]$name, [Reflection.BindingFlags]$operation, [object[]]$inputs) {
    # Looking up the COM type on a running Project instance can take hundreds
    # of milliseconds per call. The bridge process owns a single Application.
    if ($null -eq $script:dispatchType) { $script:dispatchType = $app.GetType() }
    return ,($script:dispatchType.InvokeMember($name, $operation, $null, $app, $inputs))
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
    try {
        $request = ConvertFrom-Json -InputObject $line
        $result = switch -CaseSensitive ($request.action) {
            'export' { Export-Project $request.data }
            'import' { Read-Project $request.data $false }
            'recover' { Read-Project $request.data $true }
            'update' { Update-Project $request.data $false }
            'update-recover' { Update-Project $request.data $true }
            default { throw 'Acción de programación desconocida.' }
        }
        $response = @{ status = 'ok'; result = $result }
    } catch {
        $response = @{ status = 'error'; message = $_.Exception.Message }
    }
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $response -Depth 10 -Compress))
}
