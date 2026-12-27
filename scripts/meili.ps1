<#
.SYNOPSIS
    Meilisearch sidecar manager for Morabbi (start/stop/status/restart/configure/install/uninstall).

.DESCRIPTION
    All paths are derived from the repository root, so this script works on any
    machine/clones (no hardcoded D:\morabbi). Overrides:
      -Exe / -DataDir / -Port parameters, or env MEILI_EXE / MEILI_DATA / MEILI_PORT.
    "install" registers a per-user Scheduled Task so Meili comes back after a reboot
    (no admin rights needed for the logon trigger; the boot trigger is added only
    when the script is elevated, and it silently falls back to HKCU Run key).

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts\meili.ps1 start
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts\meili.ps1 install
#>
param(
    [Parameter(Position = 0)]
    [ValidateSet("start", "stop", "status", "restart", "configure", "install", "uninstall")]
    [string]$Action = "status",

    [string]$Exe,
    [string]$DataDir,
    [int]$Port = 0,
    [string]$MasterKey = $env:MEILI_MASTER_KEY
)

$Root = Split-Path -Parent $PSScriptRoot

if (-not $Exe) { $Exe = if ($env:MEILI_EXE) { $env:MEILI_EXE } else { Join-Path $Root "services\meilisearch.exe" } }
if (-not $DataDir) { $DataDir = if ($env:MEILI_DATA) { $env:MEILI_DATA } else { Join-Path $Root "services\meili-data" } }
if (-not $Port) { $Port = if ($env:MEILI_PORT) { [int]$env:MEILI_PORT } else { 7700 } }

$Base = "http://127.0.0.1:$Port"
$TaskName = "Morabbi-Meilisearch"

# Search-quality settings for Arabic + Persian text (typo tolerance on short
# words, Arabic/Persian tokenization) plus the filters the book viewer needs.
$IndexSettings = [ordered]@{
    quran = @{
        typoTolerance       = @{ enabled = $true; minWordSizeForTypos = @{ oneTypo = 2; twoTypos = 6 } }
        localizedAttributes = @(@{ locales = @("ara", "fa"); attributePatterns = @("text", "title", "meta") })
    }
    hadiths = @{
        typoTolerance       = @{ enabled = $true; minWordSizeForTypos = @{ oneTypo = 2; twoTypos = 6 } }
        localizedAttributes = @(@{ locales = @("ara", "fa"); attributePatterns = @("text", "title", "meta") })
    }
    books = @{
        typoTolerance       = @{ enabled = $true; minWordSizeForTypos = @{ oneTypo = 2; twoTypos = 6 } }
        localizedAttributes = @(@{ locales = @("ara", "fa"); attributePatterns = @("text", "title", "meta") })
        filterableAttributes = @("bookId", "type")
    }
}

function Invoke-Meili {
    param(
        [string]$Method,
        [string]$Path,
        [int]$TimeoutSec = 30,
        [string]$BodyJson
    )
    $params = @{ Uri = "$Base$Path"; Method = $Method; TimeoutSec = $TimeoutSec; UseBasicParsing = $true }
    if ($MasterKey) { $params.Headers = @{ Authorization = "Bearer $MasterKey" } }
    if ($BodyJson) {
        $params.ContentType = "application/json; charset=utf-8"
        $params.Body = [System.Text.Encoding]::UTF8.GetBytes($BodyJson)
    }
    Invoke-RestMethod @params
}

function Wait-MeiliTask([int]$Uid, [int]$TimeoutSec = 600) {
    $stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
    while ($stopwatch.Elapsed.TotalSeconds -lt $TimeoutSec) {
        try {
            $t = Invoke-Meili GET "/tasks/$Uid" 10
            if ($t.status -eq "succeeded") { return "succeeded" }
            if ($t.status -eq "failed") { return "FAILED: $($t.error.message)" }
        }
        catch { return "unreachable: $($_.Exception.Message)" }
        Start-Sleep -Milliseconds 700
    }
    return "timeout after ${TimeoutSec}s"
}

function Test-MeiliHealth {
    try { return (Invoke-Meili -Method GET -Path "/health" -TimeoutSec 8).status -eq "available" } catch { return $false }
}

function Start-Meili {
    if (-not (Test-Path $Exe)) {
        Write-Error "meilisearch.exe not found at $Exe - download the binary there first (or pass -Exe)."
        exit 1
    }
    if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Force -Path $DataDir | Out-Null }

    if (Test-MeiliHealth) { Write-Host "Meili already running on $Base"; return }

    $argsList = @("--db-path", "`"$DataDir`"", "--http-addr", "127.0.0.1:$Port")
    if ($MasterKey) { $argsList += @("--master-key", "`"$MasterKey`"") }
    $proc = Start-Process -FilePath $Exe -ArgumentList $argsList -PassThru -WindowStyle Hidden
    Write-Host "Meili started (PID $($proc.Id)) on 127.0.0.1:$Port - data in $DataDir"

    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        if (Test-MeiliHealth) { Write-Host "health: available"; return }
    }
    Write-Warning "Meili did not report healthy within 30s - check $DataDir logs."
}

function Stop-Meili {
    $p = Get-Process -Name "meilisearch" -ErrorAction SilentlyContinue
    if ($p) { $p | Stop-Process -Force; Write-Host "stopped" } else { Write-Host "not running" }
}

function Show-MeiliStatus {
    if (-not (Test-MeiliHealth)) { Write-Host "DOWN"; exit 1 }
    $v = Invoke-Meili GET "/version" 5
    Write-Host "UP - version $($v.pkgVersion), endpoint $Base, data $DataDir"
    foreach ($idx in @("quran", "hadiths", "books")) {
        try {
            $s = Invoke-Meili GET "/indexes/$idx/stats" 15
            Write-Host ("  {0,-8} docs={1} indexMB={2} indexing={3}" -f $idx, $s.numberOfDocuments, [int]($s.indexSize / 1MB), $s.isIndexing)
        }
        catch { Write-Host "  $idx : missing" }
    }
    try {
        $pending = (Invoke-Meili GET "/tasks?statuses=enqueued,processing&limit=1" 15).total
        Write-Host "  pending tasks: $pending"
    }
    catch { }
}

function Configure-Meili {
    if (-not (Test-MeiliHealth)) { Write-Error "Meili is DOWN - start it first."; exit 1 }
    foreach ($idx in $IndexSettings.Keys) {
        $json = $IndexSettings[$idx] | ConvertTo-Json -Depth 6
        try {
            $uid = (Invoke-Meili -Method PATCH -Path "/indexes/$idx/settings" -BodyJson $json -TimeoutSec 120).taskUid
            Write-Host "$idx settings -> $(Wait-MeiliTask $uid 3600)"
        }
        catch { Write-Warning "$idx settings failed: $($_.Exception.Message)" }
    }
}

function Install-MeiliAutostart {
    $psi = Join-Path $PSScriptRoot "meili.ps1"
    $cmd = "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$psi`" start"
    $elevated = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
        ).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

    try {
        $action = New-ScheduledTaskAction -Execute "powershell.exe" `
            -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$psi`" start"
        $triggers = @(New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME")
        if ($elevated) { $triggers += New-ScheduledTaskTrigger -AtStartup }
        $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
            -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
        Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $triggers -Settings $settings `
            -Description "Morabbi Meilisearch sidecar (:7700)" -Force -ErrorAction Stop | Out-Null
        Write-Host "Scheduled task '$TaskName' registered (logon$(if ($elevated) { ' + boot' })). Elevated=$elevated"
        return
    }
    catch {
        Write-Warning "Scheduled task failed ($($_.Exception.Message)) - falling back to HKCU Run key."
    }

    $runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
    Set-ItemProperty -Path $runKey -Name "Morabbi-Meilisearch" -Value $cmd
    Write-Host "HKCU Run entry 'Morabbi-Meilisearch' set (starts at every logon)."
}

function Uninstall-MeiliAutostart {
    try { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction Stop; Write-Host "task removed" }
    catch { Write-Host "no scheduled task: $($_.Exception.Message)" }
    $runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
    if ((Get-Item $runKey -ErrorAction SilentlyContinue).Property -contains "Morabbi-Meilisearch") {
        Remove-ItemProperty -Path $runKey -Name "Morabbi-Meilisearch"
        Write-Host "HKCU Run entry removed"
    }
}

switch ($Action) {
    "start" { Start-Meili }
    "stop" { Stop-Meili }
    "status" { Show-MeiliStatus }
    "restart" { Stop-Meili; Start-Sleep -Seconds 2; Start-Meili }
    "configure" { Configure-Meili }
    "install" { Install-MeiliAutostart }
    "uninstall" { Uninstall-MeiliAutostart }
}
