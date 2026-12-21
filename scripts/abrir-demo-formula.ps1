# Abre únicamente una demo sintética de esta copia, con perfil y base propios.
[CmdletBinding()]
param([Parameter(Mandatory)][ValidatePattern('^demo-0522-[a-zA-Z0-9_-]+$')][string]$Carpeta)
$ErrorActionPreference = 'Stop'
$target = (Resolve-Path (Join-Path $PSScriptRoot '../target')).Path
$directory = (Resolve-Path (Join-Path $target $Carpeta)).Path
$exe = (Resolve-Path (Join-Path $target 'debug/powerchost.exe')).Path
$receipt = Join-Path $directory '.powerchost-test-session'
$database = Join-Path $directory 'powerchost.sqlite3'
if (!(Test-Path -LiteralPath $receipt -PathType Leaf) -or !(Test-Path -LiteralPath $database -PathType Leaf)) {
    throw 'Falta la base aislada o el recibo de la sesión de prueba.'
}
foreach ($path in @($target, $directory, $receipt, $database, "$database-wal", "$database-shm",
                    "$database-journal", (Join-Path $directory 'webview'))) {
    if (!(Test-Path -LiteralPath $path)) { continue }
    $item = Get-Item -Force -LiteralPath $path
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.LinkType) {
        throw 'Se rechazó un vínculo en las rutas de la demo.'
    }
}
$session = [guid]::NewGuid().ToString()
$start = [System.Diagnostics.ProcessStartInfo]::new()
$start.FileName = $exe
$start.WorkingDirectory = $directory
$start.UseShellExecute = $false
$start.EnvironmentVariables['POWERCHOST_TEST_DATA_DIR'] = $directory
$start.EnvironmentVariables['POWERCHOST_TEST_SESSION'] = $session
$start.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER'] = Join-Path $directory 'webview'
$start.EnvironmentVariables.Remove('WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS')
$demo = [System.Diagnostics.Process]::Start($start)
for ($i = 0; $i -lt 100; $i++) {
    Start-Sleep -Milliseconds 200
    $demo.Refresh()
    if ($demo.HasExited) { throw 'La demo se cerró durante el inicio.' }
    if ($demo.MainWindowHandle -ne 0 -and (Get-Content -LiteralPath $receipt -Raw) -eq $session) {
        [pscustomobject]@{ PID = $demo.Id; Ventana = $demo.MainWindowTitle; Base = $database; Ejecutable = $demo.Path } | Format-List
        return
    }
}
if (!$demo.HasExited) { $demo.Kill() }
throw 'No se pudo validar la ventana y el recibo de la base aislada.'
