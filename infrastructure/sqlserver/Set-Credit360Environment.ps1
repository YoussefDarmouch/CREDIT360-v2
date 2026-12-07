# Dot-source this file in the same PowerShell session that will run Maven:
#   . .\infrastructure\sqlserver\Set-Credit360Environment.ps1
# It stores credentials only in this process and its child processes.
# It never writes secrets to files or prints them.

$ErrorActionPreference = 'Stop'

$env:CREDIT360_DB_URL = 'jdbc:sqlserver://localhost:1433;databaseName=credit360_db;encrypt=true;trustServerCertificate=true'
$env:CREDIT360_FLYWAY_DB_URL = 'jdbc:sqlserver://localhost:1433;databaseName=credit360_db;encrypt=true;trustServerCertificate=true'
$env:CREDIT360_TEST_DB_URL = 'jdbc:sqlserver://localhost:1433;databaseName=credit360_test;encrypt=true;trustServerCertificate=true'
$env:CREDIT360_TEST_FLYWAY_DB_URL = 'jdbc:sqlserver://localhost:1433;databaseName=credit360_test;encrypt=true;trustServerCertificate=true'
$env:CREDIT360_CORS_ALLOWED_ORIGIN = 'http://localhost:4200'

function Set-Credit360SqlCredential {
    param(
        [Parameter(Mandatory = $true)][string]$Prefix,
        [Parameter(Mandatory = $true)][string]$Label
    )

    $login = Read-Host "SQL Server login for $Label"
    if ([string]::IsNullOrWhiteSpace($login)) {
        throw "A SQL Server login is required for $Label. No value was guessed."
    }

    $securePassword = Read-Host "SQL Server password for $Label" -AsSecureString
    if ($securePassword.Length -eq 0) {
        throw "A SQL Server password is required for $Label. No value was guessed."
    }

    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
        [Environment]::SetEnvironmentVariable("${Prefix}_USERNAME", $login, 'Process')
        [Environment]::SetEnvironmentVariable("${Prefix}_PASSWORD", $plainPassword, 'Process')
        $plainPassword = $null
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
        $securePassword.Dispose()
    }
}

Set-Credit360SqlCredential -Prefix 'CREDIT360_DB' -Label 'development runtime'
Set-Credit360SqlCredential -Prefix 'CREDIT360_FLYWAY_DB' -Label 'development migrator'
Set-Credit360SqlCredential -Prefix 'CREDIT360_TEST_DB' -Label 'test runtime'
Set-Credit360SqlCredential -Prefix 'CREDIT360_TEST_FLYWAY_DB' -Label 'test migrator'

function Set-Credit360EphemeralJwtSecret {
    param([Parameter(Mandatory = $true)][string]$Name)
    $current = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ([string]::IsNullOrWhiteSpace($current)) {
        $secretBytes = [byte[]]::new(32)
        $randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $randomGenerator.GetBytes($secretBytes) }
        finally { $randomGenerator.Dispose() }
        [Environment]::SetEnvironmentVariable($Name, [Convert]::ToBase64String($secretBytes), 'Process')
        [Array]::Clear($secretBytes, 0, $secretBytes.Length)
    }
}

Set-Credit360EphemeralJwtSecret -Name 'CREDIT360_JWT_SECRET_BASE64'
Set-Credit360EphemeralJwtSecret -Name 'CREDIT360_TEST_JWT_SECRET_BASE64'

Write-Host 'Credit360 SQL Server URLs, process credentials, and local JWT secrets are set. Secret values were not displayed.'
