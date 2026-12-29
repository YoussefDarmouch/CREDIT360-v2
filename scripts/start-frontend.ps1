$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location (Join-Path $root 'frontend')
try {
    npm.cmd start -- --host 127.0.0.1
    if ($LASTEXITCODE -ne 0) { throw "Le frontend s'est arrêté avec le code $LASTEXITCODE." }
} finally { Pop-Location }
