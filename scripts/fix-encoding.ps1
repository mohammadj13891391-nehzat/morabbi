<#
    Repair of double-encoded Persian text (UTF-8 bytes once decoded as cp1256 and
    saved again as UTF-8). Only the affected lines are converted back, using strict
    fallbacks so nothing is guessed or lost. Backups go to $env:TEMP.

    Usage:
      powershell -NoProfile -ExecutionPolicy Bypass -File scripts\fix-encoding.ps1 -DryRun
      powershell -NoProfile -ExecutionPolicy Bypass -File scripts\fix-encoding.ps1
      powershell -NoProfile -ExecutionPolicy Bypass -File scripts\fix-encoding.ps1 -Files a.cs,b.ts
#>
param(
    [string[]]$Files = @(),
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$mojiPattern = '[\u0637\u0638\u0639\u063a][\u00A0-\u00FF\u0152\u02C6]|[\u00C2\u00E2\u00CB][\u0080-\u009F\u00A0-\u00FF\u0152\u0161\u017E\u201A\u2020\u2030]|[\u00E3\u00C3][\u0080-\u00BF\u00A0-\u00BF]'
$cp1256 = [System.Text.Encoding]::GetEncoding(
    1256,
    [System.Text.EncoderExceptionFallback]::new(),
    [System.Text.DecoderExceptionFallback]::new())
$utf8Strict = [System.Text.UTF8Encoding]::new($false, $true)

if ($Files.Count -gt 0) {
    $targets = $Files | ForEach-Object { Get-Item $_ }
} else {
    $targets = Get-ChildItem -Recurse -Include *.cs, *.ts, *.html -Path backend\src, backend\tests, frontend\src |
        Where-Object { $_.FullName -notmatch '\\(bin|obj|node_modules)\\' }
}

$filesWritten = 0
$unreadable = 0
foreach ($file in $targets) {
    $bytes = [System.IO.File]::ReadAllBytes($file.FullName)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    try {
        $text = $utf8Strict.GetString($bytes)
    } catch {
        Write-Host "SKIP (not valid utf8) $($file.FullName)"
        $unreadable++
        continue
    }

    if ([regex]::Matches($text, $mojiPattern).Count -eq 0) { continue }

    # Splitting on LF keeps CR at the end of each piece, so CRLF/LF are preserved as-is.
    $lines = $text.Split([char]10)
    $fixed = 0
    $failed = 0
    for ($i = 0; $i -lt $lines.Length; $i++) {
        $line = $lines[$i]
        if (-not [regex]::IsMatch($line, $mojiPattern)) { continue }
        try {
            $candidate = $utf8Strict.GetString($cp1256.GetBytes($line))
        } catch {
            $candidate = $null
        }
        if ($candidate -and -not [regex]::IsMatch($candidate, $mojiPattern)) {
            $lines[$i] = $candidate
            $fixed++
        } else {
            $failed++
        }
    }

    Write-Host ("{0}  linesFixed={1} linesLeftAsIs={2}" -f $file.FullName, $fixed, $failed)
    if ($DryRun) { continue }

    $backup = Join-Path $env:TEMP ('morabbi-enc-' + $file.Name + '.bak')
    [System.IO.File]::WriteAllBytes($backup, $bytes)

    $writer = if ($hasBom) { [System.Text.UTF8Encoding]::new($true) } else { [System.Text.UTF8Encoding]::new($false) }
    [System.IO.File]::WriteAllText($file.FullName, [string]::Join([string][char]10, $lines), $writer)
    $filesWritten++
}

Write-Host "done. filesWritten=$filesWritten unreadable=$unreadable"
