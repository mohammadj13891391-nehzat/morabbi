# Morabbi Safe Workflow - PowerShell Script
# Usage: powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1

param(
    [Parameter(Position=0)]
    [string]$Action = "status",
    
    [Parameter(Position=1)]
    [string]$FeatureName = ""
)

$scriptRoot = Split-Path -Parent $PSScriptRoot
Set-Location $scriptRoot

Write-Host "🎯 Morabbi Safe Workflow - $(Get-Date)" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

function Write-Step($step, $description) {
    Write-Host "[$step] $description" -ForegroundColor Yellow
}

function Test-Command {
    param([string]$command, [string]$description)
    
    Write-Host "  🔨 $description..." -ForegroundColor White
    try {
        $output = & cmd /c $command 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✅ Success" -ForegroundColor Green
            return $true
        } else {
            Write-Host "  ❌ Failed: $output" -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "  ❌ Error: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

# Get current git status
function Get-GitStatus {
    $status = git status --porcelain
    if ($status) {
        return "dirty"
    } else {
        return "clean"
    }
}

function Get-CurrentBranch {
    return git branch --show-current
}

# Workflow actions
switch ($Action) {
    "status" {
        Write-Step "1" "Checking current project status..."
        
        $gitStatus = Get-GitStatus
        $branch = Get-CurrentBranch
        
        Write-Host "  📍 Branch: $branch" -ForegroundColor White
        Write-Host "  📋 Git status: $(if ($gitStatus -eq "clean") { "✅ Clean" } else { "⚠️ Dirty (uncommitted changes)" })" -ForegroundColor $(if ($gitStatus -eq "clean") { "Green" } else { "Yellow" })
        
        # Check backend health
        Write-Step "2" "Checking backend health..."
        $backendHealthy = Test-Command "curl http://localhost:3010/api/health" "Backend health check"
        Write-Host ""
        
        # Check frontend
        Write-Step "3" "Checking frontend build..."
        $frontendOk = Test-Command "cd frontend && npm run build" "Frontend build test"
        Write-Host ""
        
        # Check tests
        Write-Step "4" "Running backend tests..."
        $testsOk = Test-Command "cd backend && dotnet test tests/EducationalPlatform.Morabbi.Tests" "Backend test suite"
        Write-Host ""
        
        if ($backendHealthy -and $frontendOk -and $testsOk -and $gitStatus -eq "clean") {
            Write-Host "✅ Project is in a clean and healthy state" -ForegroundColor Green
        } else {
            Write-Host "⚠️ Project has issues that need attention" -ForegroundColor Yellow
        }
    }
    
    "branch" {
        if (-not $FeatureName) {
            Write-Host "❌ Please provide a feature name" -ForegroundColor Red
            Write-Host "Usage: safe-workflow.ps1 branch feature-name"
            exit 1
        }
        
        Write-Step "1" "Creating feature branch..."
        
        # Check current status
        $gitStatus = Get-GitStatus
        if ($gitStatus -eq "dirty") {
            Write-Host "⚠️  Working directory is dirty. Stashing changes..." -ForegroundColor Yellow
            git stash
        }
        
        # Create branch
        $branchName = "feature/$FeatureName"
        git checkout -b $branchName
        Write-Host "  ✅ Feature branch created: $branchName" -ForegroundColor Green
        
        # Create backup
        Write-Step "2" "Creating backup before changes..."
        $backupDir = "backups\$(Get-Date -Format "yyyyMMdd_HHmmss")_$FeatureName"
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
        
        if (Test-Path "backend\src") {
            Copy-Item "backend\src" "$backupDir\backend_src" -Recurse
        }
        if (Test-Path "frontend\src") {
            Copy-Item "frontend\src" "$backupDir\frontend_src" -Recurse
        }
        
        # Create manifest
        $manifest = @"
Feature Branch Backup
====================
Feature: $FeatureName
Branch: $branchName
Created: $(Get-Date)
Commit: $(git rev-parse HEAD)
Backup Path: $backupDir
"@
        $manifest | Out-File "$backupDir\manifest.txt"
        
        Write-Host "  ✅ Backup created: $backupDir" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Next steps:" -ForegroundColor White
        Write-Host "   1. Make your changes in the feature branch"
        Write-Host "   2. Run: safe-workflow.ps1 validate"
        Write-Host "   3. Run: safe-workflow.ps1 commit"
        Write-Host "   4. Create pull request when ready"
    }
    
    "validate" {
        Write-Step "1" "Validating changes before commit..."
        
        # Check for sensitive data
        Write-Host "  🔍 Checking for sensitive data..." -ForegroundColor White
        $changedFiles = git diff --cached --name-only
        $sensitiveFound = $false
        
        foreach ($file in $changedFiles) {
            if ($file -match "\.(json|cs|ts|js|ps1)$") {
                $content = Get-Content $file -Raw
                if ($content -match "password|secret|apikey") {
                    if ($file -notmatch "appsettings\.Development\.json") {
                        Write-Host "  ⚠️  Sensitive data in: $file" -ForegroundColor Yellow
                        $sensitiveFound = $true
                    }
                }
            }
        }
        
        if (-not $sensitiveFound) {
            Write-Host "  ✅ No sensitive data found" -ForegroundColor Green
        }
        
        # Check for dangerous patterns
        Write-Host "  🔍 Checking for dangerous patterns..." -ForegroundColor White
        $dangerousPatterns = @("DROP TABLE", "DELETE FROM", "TRUNCATE TABLE")
        $dangerousFound = $false
        
        foreach ($file in $changedFiles) {
            if ($file -match "\.cs$") {
                $content = Get-Content $file -Raw
                foreach ($pattern in $dangerousPatterns) {
                    if ($content -match $pattern) {
                        Write-Host "  ⚠️  Dangerous pattern '$pattern' in: $file" -ForegroundColor Yellow
                        $dangerousFound = $true
                    }
                }
            }
        }
        
        if (-not $dangerousFound) {
            Write-Host "  ✅ No dangerous patterns found" -ForegroundColor Green
        }
        
        # Run tests
        Write-Step "2" "Running validation tests..."
        $testsOk = Test-Command "cd backend && dotnet test tests/EducationalPlatform.Morabbi.Tests" "Backend tests"
        $buildOk = Test-Command "cd frontend && npm run build" "Frontend build"
        Write-Host ""
        
        if ($testsOk -and $buildOk -and -not $sensitiveFound -and -not $dangerousFound) {
            Write-Host "✅ Validation passed! Safe to commit." -ForegroundColor Green
            exit 0
        } else {
            Write-Host "❌ Validation failed. Please review the issues above." -ForegroundColor Red
            exit 1
        }
    }
    
    "commit" {
        Write-Step "1" "Preparing to commit changes..."
        
        # Check staged changes
        $staged = git diff --cached --stat
        if (-not $staged) {
            Write-Host "⚠️  No changes staged for commit" -ForegroundColor Yellow
            Write-Host "Run: git add <files> first"
            exit 1
        }
        
        # Run validation
        Write-Step "2" "Running final validation..."
        $guardian = & "$scriptRoot\scripts\guardian.ps1" validate
        if ($LASTEXITCODE -ne 0) {
            Write-Host "❌ Validation failed. Cannot commit." -ForegroundColor Red
            exit 1
        }
        
        # Create backup
        Write-Step "3" "Creating pre-commit backup..."
        $backupDir = "backups\$(Get-Date -Format "yyyyMMdd_HHmmss")_pre-commit"
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
        
        if (Test-Path "backend\src") {
            Copy-Item "backend\src" "$backupDir\backend_src" -Recurse
        }
        if (Test-Path "frontend\src") {
            Copy-Item "frontend\src" "$backupDir\frontend_src" -Recurse
        }
        
        Write-Host "  ✅ Pre-commit backup created: $backupDir" -ForegroundColor Green
        
        # Create commit
        Write-Step "4" "Creating commit..."
        $commitMessage = "Safe commit: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")"
        git commit -m $commitMessage
        
        Write-Host "✅ Commit created successfully!" -ForegroundColor Green
        Write-Host "  Backup location: $backupDir" -ForegroundColor White
        Write-Host "  To rollback: git reset --hard HEAD~1" -ForegroundColor Yellow
    }
    
    "push" {
        Write-Step "1" "Preparing to push changes..."
        
        # Run full validation
        Write-Step "2" "Running full validation..."
        $guardian = & "$scriptRoot\scripts\guardian.ps1" full
        if ($LASTEXITCODE -ne 0) {
            Write-Host "❌ Full validation failed. Cannot push." -ForegroundColor Red
            exit 1
        }
        
        # Push
        Write-Step "3" "Pushing to remote..."
        git push
        
        Write-Host "✅ Push completed successfully!" -ForegroundColor Green
    }
    
    "rollback" {
        Write-Step "1" "Rollback in progress..."
        
        # Find most recent backup
        $backups = Get-ChildItem "backups" -Directory | Sort-Object LastWriteTime -Descending
        if (-not $backups) {
            Write-Host "❌ No backups found" -ForegroundColor Red
            exit 1
        }
        
        $latestBackup = $backups[0]
        Write-Host "  📍 Using backup: $($latestBackup.FullName)" -ForegroundColor White
        
        # Restore from backup
        Write-Step "2" "Restoring from backup..."
        if (Test-Path "$($latestBackup.FullName)\backend_src") {
            Remove-Item "backend\src" -Recurse -Force
            Copy-Item "$($latestBackup.FullName)\backend_src" "backend\src" -Recurse
        }
        if (Test-Path "$($latestBackup.FullName)\frontend_src") {
            Remove-Item "frontend\src" -Recurse -Force
            Copy-Item "$($latestBackup.FullName)\frontend_src" "frontend\src" -Recurse
        }
        
        Write-Host "✅ Rollback completed!" -ForegroundColor Green
        Write-Host "  Restored from: $($latestBackup.Name)" -ForegroundColor White
        Write-Host "  You can now commit the rollback or reset the branch." -ForegroundColor Yellow
    }
    
    "clean" {
        Write-Step "1" "Cleaning up project..."
        
        # Clean build artifacts
        Write-Host "  🧹 Cleaning backend artifacts..." -ForegroundColor White
        if (Test-Path "backend\bin") { Remove-Item "backend\bin" -Recurse -Force }
        if (Test-Path "backend\obj") { Remove-Item "backend\obj" -Recurse -Force }
        
        Write-Host "  🧹 Cleaning frontend artifacts..." -ForegroundColor White
        if (Test-Path "frontend\dist") { Remove-Item "frontend\dist" -Recurse -Force }
        if (Test-Path "frontend\.angular") { Remove-Item "frontend\.angular" -Recurse -Force }
        
        Write-Host "✅ Cleanup completed!" -ForegroundColor Green
    }
    
    "help" {
        Write-Host "Usage: safe-workflow.ps1 [action] [feature-name]" -ForegroundColor White
        Write-Host ""
        Write-Host "Actions:"
        Write-Host "  status    - Check current project status"
        Write-Host "  branch    - Create feature branch with backup"
        Write-Host "  validate  - Validate changes before commit"
        Write-Host "  commit    - Safe commit with backup"
        Write-Host "  push      - Safe push with full validation"
        Write-Host "  rollback  - Rollback to last backup"
        Write-Host "  clean     - Clean build artifacts"
        Write-Host ""
        Write-Host "Examples:"
        Write-Host "  safe-workflow.ps1 status"
        Write-Host "  safe-workflow.ps1 branch new-feature"
        Write-Host "  safe-workflow.ps1 validate"
        Write-Host "  safe-workflow.ps1 commit"
        Write-Host "  safe-workflow.ps1 push"
        Write-Host "  safe-workflow.ps1 rollback"
    }
    
    default {
        Write-Host "Unknown action: $Action" -ForegroundColor Red
        . $PSScriptRoot\safe-workflow.ps1 help
        exit 1
    }
}