# Morabbi Project Guardian - PowerShell Script
# Usage: powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1

param(
    [Parameter(Position=0)]
    [string]$Action = "check"
)

$scriptRoot = Split-Path -Parent $PSScriptRoot
Set-Location $scriptRoot

Write-Host "🛡️  Morabbi Project Guardian - $(Get-Date)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Colors
$Red = [Console]::Color::Red
$Green = [Console]::Color::Green
$Yellow = [Console]::Color::Yellow
$White = [Console]::Color::White

function Write-Status($message, $color) {
    Write-Host $message -ForegroundColor $color
}

function Test-BackendHealth {
    try {
        $response = Invoke-RestMethod -Uri "http://localhost:3010/api/health" -TimeoutSec 5
        if ($response.status -eq "ok") {
            Write-Status "✅ Backend health: OK" $Green
            return $true
        } else {
            Write-Status "❌ Backend health: FAILED" $Red
            return $false
        }
    } catch {
        Write-Status "❌ Backend not accessible: $($_.Exception.Message)" $Red
        return $false
    }
}

function Test-FrontendBuild {
    try {
        $frontendDir = "$scriptRoot\frontend"
        if (Test-Path $frontendDir) {
            Set-Location $frontendDir
            $output = & npm run build 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-Status "✅ Frontend build: SUCCESS" $Green
                Set-Location $scriptRoot
                return $true
            } else {
                Write-Status "❌ Frontend build: FAILED" $Red
                Write-Host $output -ForegroundColor Yellow
                Set-Location $scriptRoot
                return $false
            }
        }
    } catch {
        Write-Status "❌ Frontend build error: $($_.Exception.Message)" $Red
        return $false
    }
}

function Test-BackendTests {
    try {
        $backendDir = "$scriptRoot\backend"
        if (Test-Path $backendDir) {
            Set-Location $backendDir
            $output = & dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-Status "✅ Backend tests: PASSED" $Green
                Set-Location $scriptRoot
                return $true
            } else {
                Write-Status "❌ Backend tests: FAILED" $Red
                Write-Host $output -ForegroundColor Yellow
                Set-Location $scriptRoot
                return $false
            }
        }
    } catch {
        Write-Status "❌ Backend test error: $($_.Exception.Message)" $Red
        return $false
    }
}

function Check-SensitiveData {
    $changedFiles = git diff --cached --name-only
    $sensitiveFiles = @()
    
    foreach ($file in $changedFiles) {
        if ($file -match "\.(json|cs|ts|js|ps1)$") {
            $fileContent = Get-Content $file -Raw
            if ($fileContent -match "password|secret|apikey|token") {
                if ($file -notmatch "appsettings\.Development\.json") {
                    $sensitiveFiles += $file
                }
            }
        }
    }
    
    if ($sensitiveFiles.Count -gt 0) {
        Write-Status "⚠️  Sensitive data detected in: " $Yellow
        $sensitiveFiles | ForEach-Object {
            Write-Host "   - $_" -ForegroundColor Yellow
        }
        return $false
    } else {
        Write-Status "✅ No sensitive data in changed files" $Green
        return $true
    }
}

function Check-DangerousPatterns {
    $changedFiles = git diff --cached --name-only
    $dangerousPatterns = @("DROP TABLE", "DELETE FROM", "TRUNCATE TABLE", "ALTER TABLE")
    $foundDangerous = $false
    
    foreach ($file in $changedFiles) {
        if ($file -match "\.cs$") {
            $fileContent = Get-Content $file -Raw
            foreach ($pattern in $dangerousPatterns) {
                if ($fileContent -match $pattern) {
                    Write-Status "⚠️  Dangerous pattern '$pattern' found in: $file" $Yellow
                    $foundDangerous = $true
                }
            }
        }
    }
    
    if ($foundDangerous) {
        return $false
    } else {
        Write-Status "✅ No dangerous patterns found" $Green
        return $true
    }
}

function Create-Backup {
    $backupDir = "$scriptRoot\backups\$(Get-Date -Format "yyyyMMdd_HHmmss")"
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    
    Write-Status "🔄 Creating backup: $backupDir" $Yellow
    
    # Backup source code
    if (Test-Path "$scriptRoot\backend\src") {
        Copy-Item "$scriptRoot\backend\src" "$backupDir\backend_src" -Recurse
    }
    if (Test-Path "$scriptRoot\frontend\src") {
        Copy-Item "$scriptRoot\frontend\src" "$backupDir\frontend_src" -Recurse
    }
    
    # Backup config files
    if (Test-Path "$scriptRoot\.gitignore") {
        Copy-Item "$scriptRoot\.gitignore" "$backupDir"
    }
    if (Test-Path "$scriptRoot\README.md") {
        Copy-Item "$scriptRoot\README.md" "$backupDir"
    }
    
    # Create manifest
    $manifest = @"
Morabbi Backup Manifest
======================
Created: $(Get-Date)
Backup Path: $backupDir
Branch: $(git branch --show-current)
Commit: $(git rev-parse HEAD)
Files Backed Up:
  - backend/src/
  - frontend/src/
  - .gitignore
  - README.md
"@
    $manifest | Out-File "$backupDir\manifest.txt"
    
    Write-Status "✅ Backup created successfully" $Green
    
    # Clean old backups (keep last 7 days)
    $oldBackups = Get-ChildItem "$scriptRoot\backups" -Directory | Where-Object {
        $_.LastWriteTime -lt (Get-Date).AddDays(-7)
    }
    foreach ($old in $oldBackups) {
        Remove-Item $old.FullName -Recurse -Force
        Write-Status "🧹 Removed old backup: $($old.Name)" $Yellow
    }
}

function Check-GitStatus {
    $gitStatus = git status --porcelain
    if ($gitStatus) {
        Write-Status "📋 Uncommitted changes:" $Yellow
        Write-Host $gitStatus -ForegroundColor Yellow
        return $false
    } else {
        Write-Status "✅ Working directory clean" $Green
        return $true
    }
}

function Monitor-System {
    $logFile = "$scriptRoot\logs\monitor-$(Get-Date -Format "yyyyMMdd").log"
    if (-not (Test-Path "$scriptRoot\logs")) {
        New-Item -ItemType Directory -Path "$scriptRoot\logs" -Force | Out-Null
    }
    
    $logContent = @"
Morabbi System Monitor Log - $(Get-Date)
========================================
"@
    $logContent | Out-File $logFile
    
    # Backend health
    $backendHealthy = Test-BackendHealth
    "Backend Health: $(if ($backendHealthy) { "OK" } else { "FAILED" })" | Out-File $logFile -Append
    
    # Frontend build
    $frontendBuildOk = Test-FrontendBuild
    "Frontend Build: $(if ($frontendBuildOk) { "SUCCESS" } else { "FAILED" })" | Out-File $logFile -Append
    
    # Backend tests
    $backendTestsOk = Test-BackendTests
    "Backend Tests: $(if ($backendTestsOk) { "PASSED" } else { "FAILED" })" | Out-File $logFile -Append
    
    Write-Status "📊 Monitor log saved: $logFile" $Green
}

# Main Action Execution
switch ($Action) {
    "check" {
        Write-Host "🔍 Running comprehensive system check..." -ForegroundColor White
        Write-Host ""
        
        $allPassed = $true
        
        # Check 1: Backend health
        if (-not (Test-BackendHealth)) { $allPassed = $false }
        
        # Check 2: Frontend build
        if (-not (Test-FrontendBuild)) { $allPassed = $false }
        
        # Check 3: Backend tests
        if (-not (Test-BackendTests)) { $allPassed = $false }
        
        # Check 4: Sensitive data
        if (-not (Check-SensitiveData)) { $allPassed = $false }
        
        # Check 5: Dangerous patterns
        if (-not (Check-DangerousPatterns)) { $allPassed = $false }
        
        # Check 6: Git status
        if (-not (Check-GitStatus)) { $allPassed = $false }
        
        Write-Host ""
        if ($allPassed) {
            Write-Status "✅ All checks passed! System is safe to commit." $Green
        } else {
            Write-Status "❌ Some checks failed. Review the issues above." $Red
        }
        
        exit $(if ($allPassed) { 0 } else { 1 })
    }
    
    "backup" {
        Create-Backup
    }
    
    "monitor" {
        Monitor-System
    }
    
    "test" {
        Write-Host "🧪 Running test suite..." -ForegroundColor White
        Write-Host ""
        
        $backendOk = Test-BackendTests
        $frontendOk = Test-FrontendBuild
        $healthOk = Test-BackendHealth
        
        Write-Host ""
        if ($backendOk -and $frontendOk -and $healthOk) {
            Write-Status "✅ All tests passed!" $Green
            exit 0
        } else {
            Write-Status "❌ Some tests failed!" $Red
            exit 1
        }
    }
    
    "validate" {
        Write-Host "🛡️ Validating changes before commit..." -ForegroundColor White
        Write-Host ""
        
        $sensitiveOk = Check-SensitiveData
        $dangerousOk = Check-DangerousPatterns
        $gitOk = Check-GitStatus
        
        Write-Host ""
        if ($sensitiveOk -and $dangerousOk) {
            Write-Status "✅ Validation passed. Safe to commit." $Green
            exit 0
        } else {
            Write-Status "❌ Validation failed. Review the issues above." $Red
            exit 1
        }
    }
    
    "full" {
        Write-Host "🔧 Running full system check and backup..." -ForegroundColor White
        Write-Host ""
        
        # Run all checks
        $allPassed = $true
        
        if (-not (Test-BackendHealth)) { $allPassed = $false }
        if (-not (Test-FrontendBuild)) { $allPassed = $false }
        if (-not (Test-BackendTests)) { $allPassed = $false }
        if (-not (Check-SensitiveData)) { $allPassed = $false }
        if (-not (Check-DangerousPatterns)) { $allPassed = $false }
        
        Write-Host ""
        
        if ($allPassed) {
            Write-Status "✅ All checks passed. Creating backup..." $Green
            Create-Backup
            Write-Status "✅ Full system check and backup completed successfully!" $Green
            exit 0
        } else {
            Write-Status "❌ Some checks failed. Backup not created." $Red
            exit 1
        }
    }
    
    default {
        Write-Host "Usage: guardian.ps1 [check|backup|monitor|test|validate|full]" -ForegroundColor White
        Write-Host ""
        Write-Host "Actions:"
        Write-Host "  check    - Run all system checks"
        Write-Host "  backup   - Create a backup snapshot"
        Write-Host "  monitor  - Monitor system and log results"
        Write-Host "  test     - Run test suite only"
        Write-Host "  validate - Validate changes before commit"
        Write-Host "  full     - Run full check and backup"
        exit 1
    }
}