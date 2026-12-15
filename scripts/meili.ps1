# Meilisearch sidecar - start/stop/status
# Usage: .\scripts\meili.ps1 start|stop|status|restart
param(
    [Parameter(Position=0, Mandatory=$true)][ValidateSet("start","stop","status","restart")][string]$Action
)

$svcDir = "D:\morabbi\services"
$exe    = Join-Path $svcDir "meilisearch.exe"
$data   = Join-Path $svcDir "meili-data"
$port   = 7700

if (-not (Test-Path $exe)) { Write-Error "meilisearch.exe not found at $exe - download it first."; exit 1 }

switch ($Action) {
    start {
        if (Test-Path $data) { Write-Host "data dir: $data" } else { New-Item -ItemType Directory -Force -Path $data | Out-Null }
        $proc = Start-Process -FilePath $exe -ArgumentList @("--db-path", $data, "--http-addr", "127.0.0.1:$port") -PassThru -WindowStyle Hidden
        Write-Host "Meili started (PID $($proc.Id)) on 127.0.0.1:$port - data in $data"
        Start-Sleep -Seconds 3
        try {
            (Invoke-WebRequest "http://127.0.0.1:$port/health" -UseBasicParsing).Content
        } catch {
            Write-Host "waiting... retry:"
            (Invoke-WebRequest "http://127.0.0.1:$port/health" -UseBasicParsing).Content
        }
    }
    stop {
        $p = Get-Process -Name "meilisearch" -ErrorAction SilentlyContinue
        if ($p) { $p | Stop-Process -Force; Write-Host "stopped" } else { Write-Host "not running" }
    }
    status {
        try { Write-Host (Invoke-WebRequest "http://127.0.0.1:$port/health" -UseBasicParsing).Content } catch { Write-Host "DOWN"; exit 1 }
    }
    restart {
        & $MyInvocation.MyCommand.Path stop
        & $MyInvocation.MyCommand.Path start
    }
}
