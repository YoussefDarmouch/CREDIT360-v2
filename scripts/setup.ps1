param([switch] $SkipNpmInstall)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Require-CommandVersion([string] $Name, [string] $Arguments, [string] $Expected) {
    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $command) { throw "$Name est requis ($Expected). Installez-le puis relancez setup.ps1." }
    & $Name $Arguments | Select-Object -First 1
}

Require-CommandVersion 'java' '-version' 'Java 21 LTS'
Require-CommandVersion 'node' '--version' 'Node.js 22 LTS'
Require-CommandVersion 'npm' '--version' 'npm fourni avec Node.js'

$envPath = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envPath)) {
    Copy-Item -LiteralPath (Join-Path $root '.env.example') -Destination $envPath
    Write-Host 'Fichier .env créé depuis .env.example. Renseignez-y les identifiants SQL locaux et une clé JWT aléatoire.'
} else {
    Write-Host '.env existe déjà; il a été conservé.'
}

if (-not $SkipNpmInstall) {
    Push-Location (Join-Path $root 'frontend')
    try { npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci a échoué.' } }
    finally { Pop-Location }
}

Write-Host 'Configuration initiale terminée. Vérifiez SQL Server et .env avant le premier démarrage.'
