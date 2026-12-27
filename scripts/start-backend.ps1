<#
.SYNOPSIS
    Starts the Morabbi backend in a hidden window (dotnet run --no-build),
    logging to logs\backend.push.out / backend.push.err. Used by the
    pre-push hook to restore the API after running the backend tests.
#>
$Root = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$LogDir = Join-Path $Root "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }

$out = Join-Path $LogDir "backend.push.out"
$err = Join-Path $LogDir "backend.push.err"

# If something is already listening on 3010, do not spawn a second instance.
$already = Get-NetTCPConnection -LocalPort 3010 -State Listen -ErrorAction SilentlyContinue
if ($already) {
    Write-Output "Backend already listening on 3010 - not starting another instance"
    exit 0
}

Start-Process -FilePath "dotnet" `
    -ArgumentList "run","--no-build","--project","src\EducationalPlatform.Morabbi.API" `
    -WorkingDirectory $BackendDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $out `
    -RedirectStandardError $err

Write-Output "Backend start issued (logs: logs\backend.push.out / .err)"
exit 0
