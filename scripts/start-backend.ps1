param([switch] $InitializeDemoAccounts)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw 'Fichier .env absent. Exécutez .\scripts\setup.ps1 puis configurez-le.' }

Get-Content -LiteralPath $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#') -and $line -match '^([^=]+)=(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1].Trim(), $Matches[2].Trim(), 'Process')
    }
}

$profile = 'dev'
if ($InitializeDemoAccounts) { $profile = 'dev,local-demo-users' }
Push-Location (Join-Path $root 'backend')
try {
    & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=$profile"
    if ($LASTEXITCODE -ne 0) { throw "Le backend s'est arrêté avec le code $LASTEXITCODE." }
} finally { Pop-Location }
