param(
    [Parameter(Mandatory = $true)]
    [Guid] $ChallengeId,
    [string] $Directory = (Join-Path $env:USERPROFILE '.credit360\otp-outbox')
)

$ErrorActionPreference = 'Stop'
$entryPath = Join-Path $Directory ($ChallengeId.ToString().ToLowerInvariant() + '.otp')
$claimedPath = Join-Path $Directory ($ChallengeId.ToString().ToLowerInvariant() + '.claimed-' + [Guid]::NewGuid().ToString('N'))
$keyPath = Join-Path $Directory '.mailbox-key'

function Get-HmacSha256([byte[]] $Key, [byte[]] $Value) {
    $hmac = [System.Security.Cryptography.HMACSHA256]::new($Key)
    try { return ,$hmac.ComputeHash($Value) } finally { $hmac.Dispose() }
}

function Join-Bytes([byte[][]] $Parts) {
    $length = 0
    foreach ($part in $Parts) { $length += $part.Length }
    $result = [byte[]]::new($length)
    $offset = 0
    foreach ($part in $Parts) { [Array]::Copy($part, 0, $result, $offset, $part.Length); $offset += $part.Length }
    return ,$result
}

try {
    # Atomic claim makes retrieval one-time even when two shells race.
    [System.IO.File]::Move($entryPath, $claimedPath)
    $entry = [System.IO.File]::ReadAllBytes($claimedPath)
    if ($entry.Length -lt 64) { throw 'The local OTP entry is malformed.' }
    $key = [System.IO.File]::ReadAllBytes($keyPath)
    if ($key.Length -ne 32) { throw 'The local OTP mailbox key is invalid.' }

    $nonce = [byte[]]::new(16)
    [Array]::Copy($entry, 0, $nonce, 0, 16)
    $cipherLength = $entry.Length - 48
    if ($cipherLength -lt 16 -or ($cipherLength % 16) -ne 0) { throw 'The local OTP entry is malformed.' }
    $ciphertext = [byte[]]::new($cipherLength)
    [Array]::Copy($entry, 16, $ciphertext, 0, $cipherLength)
    $tag = [byte[]]::new(32)
    [Array]::Copy($entry, 16 + $cipherLength, $tag, 0, 32)

    $encryptionKey = Get-HmacSha256 $key ([Text.Encoding]::ASCII.GetBytes('credit360:local-demo-otp-mailbox:v1:encryption'))
    $authenticationKey = Get-HmacSha256 $key ([Text.Encoding]::ASCII.GetBytes('credit360:local-demo-otp-mailbox:v1:authentication'))
    $prefix = [Text.Encoding]::ASCII.GetBytes('credit360:local-demo-otp-mailbox:entry:v1:' + $ChallengeId.ToString().ToLowerInvariant() + ':')
    $expectedTag = Get-HmacSha256 $authenticationKey (Join-Bytes @($prefix, $nonce, $ciphertext))

    $difference = 0
    for ($i = 0; $i -lt $tag.Length; $i++) { $difference = $difference -bor ($tag[$i] -bxor $expectedTag[$i]) }
    if ($difference -ne 0) { throw 'The local OTP entry failed authentication.' }

    $aes = [System.Security.Cryptography.Aes]::Create()
    try {
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
        $aes.KeySize = 256
        $aes.BlockSize = 128
        $aes.Key = $encryptionKey
        $aes.IV = $nonce
        $decryptor = $aes.CreateDecryptor()
        try { $plaintext = $decryptor.TransformFinalBlock($ciphertext, 0, $ciphertext.Length) }
        finally { $decryptor.Dispose() }
    }
    finally { $aes.Dispose() }

    $payload = [Text.Encoding]::ASCII.GetString($plaintext).Split('|')
    if ($payload.Length -ne 2 -or $payload[1] -notmatch '^\d{6}$') { throw 'The local OTP entry payload is invalid.' }
    $expiresAt = [DateTimeOffset]::FromUnixTimeMilliseconds([long]$payload[0])
    if ($expiresAt -le [DateTimeOffset]::UtcNow) { throw 'The local OTP has expired. Request a new challenge.' }

    [Console]::WriteLine($payload[1])
}
catch {
    throw "Demo OTP unavailable: $($_.Exception.Message)"
}
finally {
    Remove-Item -LiteralPath $claimedPath -Force -ErrorAction SilentlyContinue
    foreach ($name in 'key','encryptionKey','authenticationKey','expectedTag','plaintext','entry','ciphertext','tag','nonce') {
        $value = Get-Variable -Name $name -ValueOnly -ErrorAction SilentlyContinue
        if ($value -is [byte[]]) { [Array]::Clear($value, 0, $value.Length) }
    }
}
