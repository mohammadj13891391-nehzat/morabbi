# Morabbi Quick Setup - PowerShell Script
# Usage: powershell -ExecutionPolicy Bypass -File scripts/quick-setup.ps1

param(
    [Parameter(Position=0)]
    [string]$Action = "setup"
)

$scriptRoot = Split-Path -Parent $PSScriptRoot
Set-Location $scriptRoot

Write-Host "🚀 Morabbi Quick Setup - $(Get-Date)" -ForegroundColor Cyan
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

# Setup actions
switch ($Action) {
    "setup" {
        Write-Step "1" "Creating guardian system directories..."
        
        # Create necessary directories
        $directories = @("scripts", "backups", "logs")
        foreach ($dir in $directories) {
            if (-not (Test-Path $dir)) {
                New-Item -ItemType Directory -Path $dir -Force | Out-Null
                Write-Host "  ✅ Created directory: $dir" -ForegroundColor Green
            }
        }
        
        Write-Step "2" "Setting up git hooks..."
        
        # Create pre-commit hook
        $preCommitContent = @'
#!/bin/bash
echo "🔍 Morabbi Guardian: Pre-commit checks starting..."

# Check for sensitive data
if git diff --cached --name-only | xargs grep -l 'password\|secret\|key' | grep -v 'appsettings\.Development\.json'; then
    echo "❌ Error: Sensitive data detected in commit!"
    echo "Files with potential sensitive data:"
    git diff --cached --name-only | xargs grep -l 'password\|secret\|key' | grep -v 'appsettings\.Development\.json'
    exit 1
fi

# Check for database migrations
if git diff --cached --name-only | grep -E 'Migrations/.*\.cs$' | head -1; then
    echo "⚠️ Warning: Database migration files changed!"
    echo "Please ensure these changes are tested:"
    git diff --cached --name-only | grep -E 'Migrations/.*\.cs$'
    read -p "Continue? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Check for breaking API changes
if git diff --cached --name-only | grep -E 'Controllers/.*\.cs$' | head -1; then
    echo "⚠️ Warning: API controllers changed!"
    echo "Please check for breaking changes:"
    git diff --cached --name-only | grep -E 'Controllers/.*\.cs$'
    read -p "Continue? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo "✅ Pre-commit checks passed!"
'@
        
        Set-Content -Path ".git/hooks/pre-commit" -Value $preCommitContent
        chmod +x ".git/hooks/pre-commit"
        Write-Host "  ✅ Created pre-commit hook" -ForegroundColor Green
        
        # Create pre-push hook
        $prePushContent = @'
#!/bin/sh
# Morabbi Guardian pre-push hook.
#
# Sequence (order matters):
#   0. Pause the watchdog (logs\watchdog.paused) and stop the backend so
#      `dotnet test` can rebuild without DLL locks from a running API.
#   1. dotnet test   -> hard fail on error
#   2. start backend (needed for the health check, and for normal dev)
#   3. stop the frontend dev server, then npm build
#      (`ng serve` and `ng build` cannot run concurrently - they deadlock)
#   4. start the frontend dev server again
#   5. API health    -> wait up to 90s, hard fail if it never comes up
#
# The pause file is always removed on exit (trap), so the watchdog
# resumes even if a step fails.

echo "🚀 Morabbi Guardian: Pre-push checks starting..."

PAUSE_FILE="logs/watchdog.paused"
mkdir -p logs
echo "pre-push $(date)" > "$PAUSE_FILE"
trap 'rm -f "$PAUSE_FILE"' EXIT

echo "⏸️  Pausing watchdog and stopping backend for tests..."
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/stop-backend.ps1
if [ $? -ne 0 ]; then
    echo "❌ Could not stop backend on :3010 - aborting push"
    exit 1
fi

# 1. Run backend tests
echo "🧪 Running backend tests..."
cd backend
if dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity quiet 2>&1; then
    echo "✅ Backend tests passed"
else
    echo "❌ Backend tests failed!"
    cd ..
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-backend.ps1
    exit 1
fi
cd ..

# 2. Restart backend (API must be up for the health check below)
echo "🔄 Restarting backend..."
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-backend.ps1

# 3. Check frontend build (backend warms up in the background meanwhile).
#    ng serve must be parked first: concurrent ng serve + ng build deadlocks.
echo "⏸️  Stopping frontend dev server for build check..."
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/stop-frontend.ps1

echo "🔨 Checking frontend build..."
cd frontend
if npm run build 2>&1 | grep -q "error"; then
    echo "❌ Frontend build failed!"
    cd ..
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-frontend.ps1
    exit 1
else
    echo "✅ Frontend build passed"
fi
cd ..

# 4. Restart the frontend dev server (first compile takes ~60s)
echo "🔄 Restarting frontend dev server..."
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-frontend.ps1

# 5. Check API health (wait for the fresh backend instance)
echo "🏥 Checking API health..."
tries=0
while [ $tries -lt 18 ]; do
    if curl -s http://localhost:3010/api/health | grep -q '"status":"ok"'; then
        echo "✅ API health check passed"
        break
    fi
    tries=$((tries+1))
    sleep 5
done
if [ $tries -ge 18 ]; then
    echo "❌ API did not become healthy within 90s (see logs\backend.push.out / .err)"
    exit 1
fi

echo "✅ All pre-push checks passed!"
'@
        
        Set-Content -Path ".git/hooks/pre-push" -Value $prePushContent
        chmod +x ".git/hooks/pre-push"
        Write-Host "  ✅ Created pre-push hook" -ForegroundColor Green
        
        Write-Step "3" "Creating guardian scripts..."
        
        # Copy guardian script
        Copy-Item "scripts\guardian.ps1" ".git/hooks/" -Force
        Write-Host "  ✅ Copied guardian script to hooks" -ForegroundColor Green
        
        # Create post-commit hook
        $postCommitContent = @'
#!/bin/bash
echo "📊 Morabbi Guardian: Creating backup snapshot..."

# Create backup of current state
BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

# Copy important files
cp -r backend/src "$BACKUP_DIR/backend_src"
cp -r frontend/src "$BACKUP_DIR/frontend_src"
cp .gitignore "$BACKUP_DIR/"
cp README.md "$BACKUP_DIR/"

# Create backup info
cat > "$BACKUP_DIR/info.txt" << EOF
Backup created: $(date)
Commit: $(git rev-parse HEAD)
Branch: $(git branch --show-current)
Author: $(git log -1 --pretty=format:'%an <%ae>')
Message: $(git log -1 --pretty=format:'%s')
EOF

echo "✅ Backup snapshot created: $BACKUP_DIR"
'@
        
        Set-Content -Path ".git/hooks/post-commit" -Value $postCommitContent
        chmod +x ".git/hooks/post-commit"
        Write-Host "  ✅ Created post-commit hook" -ForegroundColor Green
        
        Write-Step "4" "Testing guardian system..."
        
        # Test the guardian script
        $guardianTest = & "$scriptRoot\scripts\guardian.ps1" test
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✅ Guardian system test passed" -ForegroundColor Green
        } else {
            Write-Host "  ⚠️ Guardian system test failed, but setup continues" -ForegroundColor Yellow
        }
        
        Write-Host ""
        Write-Host "🎉 Guardian system setup completed!" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Next steps:" -ForegroundColor White
        Write-Host "   1. Run: safe-workflow.ps1 status"
        Write-Host "   2. Run: safe-workflow.ps1 branch new-feature"
        Write-Host "   3. Make your changes"
        Write-Host "   4. Run: safe-workflow.ps1 validate"
        Write-Host "   5. Run: safe-workflow.ps1 commit"
        Write-Host ""
        Write-Host "🛡️ Your project is now protected!" -ForegroundColor Green
    }
    
    "test" {
        Write-Step "1" "Testing guardian system..."
        
        # Test all components
        $tests = @(
            @{ name = "Backend Health"; command = "curl http://localhost:3010/api/health"; description = "Backend health check" },
            @{ name = "Backend Tests"; command = "cd backend && dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal"; description = "Backend test suite" },
            @{ name = "Frontend Build"; command = "cd frontend && npm run build"; description = "Frontend build test" },
            @{ name = "Git Status"; command = "git status --porcelain"; description = "Git working directory" }
        )
        
        $passed = 0
        $failed = 0
        
        foreach ($test in $tests) {
            Write-Host "  🧪 Testing $($test.name)..." -ForegroundColor White
            try {
                $output = & cmd /c $test.command 2>&1
                if ($LASTEXITCODE -eq 0) {
                    Write-Host "  ✅ $($test.name) passed" -ForegroundColor Green
                    $passed++
                } else {
                    Write-Host "  ❌ $($test.name) failed" -ForegroundColor Red
                    Write-Host "     Output: $output" -ForegroundColor Yellow
                    $failed++
                }
            } catch {
                Write-Host "  ❌ $($test.name) error: $($_.Exception.Message)" -ForegroundColor Red
                $failed++
            }
        }
        
        Write-Host ""
        Write-Host "📊 Test Results:" -ForegroundColor White
        Write-Host "   Passed: $passed" -ForegroundColor Green
        Write-Host "   Failed: $failed" -ForegroundColor Red
        
        if ($failed -eq 0) {
            Write-Host "✅ All tests passed!" -ForegroundColor Green
            exit 0
        } else {
            Write-Host "❌ Some tests failed" -ForegroundColor Red
            exit 1
        }
    }
    
    "status" {
        Write-Step "1" "Checking guardian system status..."
        
        $hooks = @("pre-commit", "pre-push", "post-commit")
        foreach ($hook in $hooks) {
            $hookPath = ".git/hooks/$hook"
            if (Test-Path $hookPath) {
                Write-Host "  ✅ $hook hook exists" -ForegroundColor Green
            } else {
                Write-Host "  ❌ $hook hook missing" -ForegroundColor Red
            }
        }
        
        $directories = @("scripts", "backups", "logs")
        foreach ($dir in $directories) {
            if (Test-Path $dir) {
                Write-Host "  ✅ $dir directory exists" -ForegroundColor Green
            } else {
                Write-Host "  ❌ $dir directory missing" -ForegroundColor Red
            }
        }
        
        Write-Step "2" "Checking project health..."
        & "$scriptRoot\scripts\guardian.ps1" test
    }
    
    "help" {
        Write-Host "Usage: quick-setup.ps1 [action]" -ForegroundColor White
        Write-Host ""
        Write-Host "Actions:"
        Write-Host "  setup    - Setup the guardian system (default)"
        Write-Host "  test     - Test the guardian system"
        Write-Host "  status   - Check guardian system status"
        Write-Host "  help     - Show this help message"
        Write-Host ""
        Write-Host "Examples:"
        Write-Host "  quick-setup.ps1 setup"
        Write-Host "  quick-setup.ps1 test"
        Write-Host "  quick-setup.ps1 status"
    }
    
    default {
        Write-Host "Unknown action: $Action" -ForegroundColor Red
        . $PSScriptRoot\quick-setup.ps1 help
        exit 1
    }
}