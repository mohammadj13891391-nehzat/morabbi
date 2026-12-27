# Morabbi System Monitor
# Automated monitoring and logging

$scriptRoot = Get-Location
Set-Location $scriptRoot

$logFile = "logs\monitor-$(Get-Date -Format "yyyyMMdd").log"
if (-not (Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" -Force | Out-Null
}

$logContent = @"
Morabbi System Monitor Log - $(Get-Date)
========================================
"@

# Monitor API health
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3010/api/health" -UseBasicParsing -TimeoutSec 5
    $apiStatus = $response.Content | ConvertFrom-Json
    $logContent += "API Health Check: $($apiStatus.status) - OK`n"
} catch {
    $logContent += "API Health Check: FAILED - $($_.Exception.Message)`n"
}

# Monitor database connection
try {
    Set-Location "$scriptRoot\backend"
    $dbCheck = & dotnet ef database info 2>&1
    if ($LASTEXITCODE -eq 0) {
        $logContent += "Database Check: OK`n"
    } else {
        $logContent += "Database Check: FAILED - $dbCheck`n"
    }
    Set-Location $scriptRoot
} catch {
    $logContent += "Database Check: ERROR - $($_.Exception.Message)`n"
    Set-Location $scriptRoot
}

# Monitor frontend build
try {
    Set-Location "$scriptRoot\frontend"
    $buildCheck = & npm run build 2>&1
    if ($LASTEXITCODE -eq 0) {
        $logContent += "Frontend Build: OK`n"
    } else {
        $logContent += "Frontend Build: FAILED`n"
    }
    Set-Location $scriptRoot
} catch {
    $logContent += "Frontend Build: ERROR - $($_.Exception.Message)`n"
    Set-Location $scriptRoot
}

# Monitor git status
$gitStatus = & git status --porcelain 2>&1
if ($gitStatus) {
    $logContent += "Git Status: DIRTY (uncommitted changes)`n"
} else {
    $logContent += "Git Status: CLEAN`n"
}

# Add summary
$lastCommit = & git log --oneline -1 2>&1
$logContent += "Last Commit: $lastCommit`n"

$logContent | Out-File $logFile -Append
Write-Host "Monitor log saved to: $logFile" -ForegroundColor Green