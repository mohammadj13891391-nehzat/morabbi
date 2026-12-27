<#
.SYNOPSIS
    Starts the Morabbi frontend dev server (npm start / ng serve on :4210)
    in a hidden window, logging to logs\frontend.push.out / .err. Used by
    the pre-push hook to restore the dev server after the build check.
#>
$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$LogDir = Join-Path $Root "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }

# If something is already listening on 4210 (e.g. the watchdog already
# restarted it), do not spawn a second instance.
$already = Get-NetTCPConnection -LocalPort 4210 -State Listen -ErrorAction SilentlyContinue
if ($already) {
    Write-Output "Frontend already listening on 4210 - not starting another instance"
    exit 0
}

$out = Join-Path $LogDir "frontend.push.out"
$err = Join-Path $LogDir "frontend.push.err"

if ($IsWindows -or $env:OS -eq "Windows_NT") {
    $exe = "cmd.exe"
    $args = "/c npm start"
} else {
    $exe = "sh"
    $args = "-c npm start"
}

Start-Process -FilePath $exe -ArgumentList $args `
    -WorkingDirectory $FrontendDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $out `
    -RedirectStandardError $err

Write-Output "Frontend start issued (first compile ~60s, logs: logs\frontend.push.out / .err)"
exit 0
