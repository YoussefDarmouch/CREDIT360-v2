param(
    [Parameter(Mandatory = $true)] [Guid] $ChallengeId,
    [string] $Directory = (Join-Path $env:USERPROFILE '.credit360\otp-outbox')
)
$ErrorActionPreference = 'Stop'
$scriptPath = Join-Path $PSScriptRoot '..\infrastructure\sqlserver\Get-Credit360DemoOtp.ps1'
& $scriptPath -ChallengeId $ChallengeId -Directory $Directory
