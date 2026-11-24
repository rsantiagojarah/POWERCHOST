$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$invariant = [Globalization.CultureInfo]::InvariantCulture
$script:exportApp = $null
$script:exportProject = $null

# Some running Project instances expose these members through IDispatch only.
function Invoke-ProjectApp($app, [string]$name, [Reflection.BindingFlags]$operation, [object[]]$inputs) {
    return ,($app.GetType().InvokeMember($name, $operation, $null, $app, $inputs))
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
    try {
        $request = ConvertFrom-Json -InputObject $line
        $result = switch -CaseSensitive ($request.action) {
            'export' { Export-Project $request.data }
            'import' { Read-Project $request.data $false }
            'recover' { Read-Project $request.data $true }
            default { throw 'Acción de programación desconocida.' }
        }
        $response = @{ status = 'ok'; result = $result }
    } catch {
        $response = @{ status = 'error'; message = $_.Exception.Message }
    }
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $response -Depth 10 -Compress))
}
