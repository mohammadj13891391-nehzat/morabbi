# سیستم محافظت پروژه مورابی (Morabbi Guardian System)

> تاریخ: ۱۳ آذر ۱۴۰۵ (۲۰۲۶-۱۲-۱۳)  
> هدف: ایجاد سیستم محافظت چندلایه برای جلوگیری از خرابکاری در پروژه  
> اصول: ایمنی، بازگشت‌پذیری، کنترل تغییرات، نظارت مستمر

---

## 📊 وضعیت فعلی پروژه

### وضعیت Git
- **وضعیت**: فعال با commit‌های منظم
- **branch اصلی**: master
- **تعداد commit**: ۱۰+ commit در تاریخ‌های اخیر
- **remote**: origin@github.com:mohammadj13891391-nehzat/morabbi.git

### ساختار پروژه
```
D:\morabbi\
├── backend/                 # ASP.NET Core 10 + SQL Server
│   ├── src/
│   │   ├── EducationalPlatform.Morabbi.API/          # API Layer
│   │   ├── EducationalPlatform.Morabbi.Application/  # Application Layer
│   │   ├── EducationalPlatform.Morabbi.Domain/       # Domain Layer
│   │   └── EducationalPlatform.Morabbi.Infrastructure/ # Infrastructure Layer
│   └── tests/               # Unit Tests (17 xUnit tests)
├── frontend/                # Angular 21 standalone
│   └── src/app/features/    # 18 feature modules
├── .gitignore               # فایل ignore کامل
├── .git/                   # Git repository
└── logs/                    # لاگ‌های سیستم
```

### نقاط آسیب‌پذیر شناسایی شده
1. **فایل‌های configuration** حاوی اطلاعات حساس
2. **migrationهای پایگاه داده** که می‌توانند داده‌ها را تغییر دهند
3. **تغییرات مستقیم در لایه‌های اصلی** بدون تست
4. **فایل‌های environment** با مقادیر حساس
5. **تغییرات در داده‌های اصلی** (قرآن، روایات)

---

## 🛡️ سیستم محافظت چندلایه

### لایه ۱: Git Hooks (محافظت در سطح commit)

#### ۱.۱. Pre-commit Hook
```bash
# .git/hooks/pre-commit
#!/bin/bash

echo "🔍 Morabbi Guardian: Pre-commit checks starting..."

# 1. Check for sensitive data in committed files
if git diff --cached --name-only | grep -E '\.(json|cs|ts|js)$' | xargs grep -l 'password\|secret\|key' | grep -v 'appsettings\.Development\.json'; then
    echo "❌ Error: Sensitive data detected in commit!"
    echo "Files with potential sensitive data:"
    git diff --cached --name-only | grep -E '\.(json|cs|ts|js)$' | xargs grep -l 'password\|secret\|key' | grep -v 'appsettings\.Development\.json'
    exit 1
fi

# 2. Check for database migration changes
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

# 3. Check for breaking changes in API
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

# 4. Check for frontend build
if git diff --cached --name-only | grep -E 'frontend/src/.*\.(ts|html|css)$' | head -1; then
    echo "🔨 Frontend files changed, checking build..."
    cd frontend
    if npm run build; then
        echo "✅ Frontend build successful"
        cd ..
    else
        echo "❌ Frontend build failed!"
        exit 1
    fi
fi

echo "✅ Pre-commit checks passed!"
```

#### ۱.۲. Pre-push Hook
```bash
# .git/hooks/pre-push
#!/bin/bash

echo "🚀 Morabbi Guardian: Pre-push checks starting..."

# 1. Run all tests
echo "🧪 Running backend tests..."
cd backend
if dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal; then
    echo "✅ Backend tests passed"
else
    echo "❌ Backend tests failed!"
    exit 1
fi

# 2. Check frontend build
echo "🔨 Checking frontend build..."
cd ../frontend
if npm run build; then
    echo "✅ Frontend build passed"
else
    echo "❌ Frontend build failed!"
    exit 1
fi

# 3. Check API health
echo "🏥 Checking API health..."
cd ..
if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
    echo "✅ API health check passed"
else
    echo "❌ API health check failed!"
    exit 1
fi

echo "✅ All pre-push checks passed!"
```

#### ۱.۳. Post-commit Hook
```bash
# .git/hooks/post-commit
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
```

### لایه ۲: Validation Scripts (بررسی قبل از تغییر)

#### ۲.۱. Script بررسی سلامت سیستم
```bash
#!/bin/bash
# scripts/health-check.sh

echo "🏥 Morabbi Health Check System"
echo "================================"

# Check backend health
echo "1. Checking backend health..."
if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
    echo "   ✅ Backend is healthy"
else
    echo "   ❌ Backend is unhealthy"
    exit 1
fi

# Check database connection
echo "2. Checking database connection..."
cd backend
if dotnet ef database info; then
    echo "   ✅ Database is accessible"
else
    echo "   ❌ Database connection failed"
    exit 1
fi

# Check frontend build
echo "3. Checking frontend build..."
cd ../frontend
if npm run build; then
    echo "   ✅ Frontend build successful"
else
    echo "   ❌ Frontend build failed"
    exit 1
fi

# Check test coverage
echo "4. Running tests..."
cd ..
if dotnet test tests/EducationalPlatform.Morabbi.Tests --collect:"XPlat Code Coverage" --results-directory coverage; then
    echo "   ✅ All tests passed"
else
    echo "   ❌ Some tests failed"
    exit 1
fi

echo "✅ All health checks passed!"
```

#### ۲.۲. Script بررسی تغییرات خطرناک
```bash
#!/bin/bash
# scripts/safe-changes-check.sh

echo "🛡️ Morabbi Safe Changes Checker"
echo "=============================="

# Check for dangerous patterns
echo "1. Checking for dangerous patterns..."
DANGEROUS_PATTERNS=(
    "DROP TABLE"
    "DELETE FROM"
    "TRUNCATE TABLE"
    "ALTER TABLE.*DROP"
    "DROP COLUMN"
    "DROP CONSTRAINT"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
    if git diff --name-only | xargs grep -l "$pattern" 2>/dev/null; then
        echo "   ⚠️  Warning: Found dangerous pattern '$pattern'"
        git diff --name-only | xargs grep -l "$pattern" | while read file; do
            echo "      In file: $file"
        done
        read -p "Continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
done

# Check for breaking API changes
echo "2. Checking for breaking API changes..."
if git diff --name-only | grep -E 'Controllers/.*\.cs$' | head -1; then
    echo "   ⚠️  API controllers changed"
    echo "   Checking for breaking changes..."
    
    # Check for removed endpoints
    if git diff --name-only | xargs grep -E 'Route\("[^"]*"\)' | grep -E '^\-'; then
        echo "   ❌ Found removed API endpoints!"
        exit 1
    fi
    
    # Check for changed method signatures
    if git diff --name-only | xargs grep -E 'public.*async.*Task<IActionResult>' | grep -E '^\+.*public.*async.*Task<IActionResult>' | grep -E '^\-.*public.*async.*Task<IActionResult>'; then
        echo "   ⚠️  Found changed API method signatures"
        read -p "Continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
fi

echo "✅ No dangerous changes detected!"
```

### لایه ۳: Branch Protection (محافظت در سطح branch)

#### ۳.۱. Protection Rules for master branch
```bash
# .github/workflows/branch-protection.yml
name: Branch Protection

on:
  push:
    branches: [ master ]
  pull_request:
    branches: [ master ]

jobs:
  protect:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
        
      - name: Run pre-commit checks
        run: |
          chmod +x .git/hooks/pre-commit
          .git/hooks/pre-commit
        
      - name: Run tests
        run: |
          cd backend
          dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal
          cd ../frontend
          npm run build
        
      - name: Check API health
        run: |
          if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
            echo "API health check passed"
          else
            echo "API health check failed"
            exit 1
          fi
        
      - name: Create backup
        run: |
          mkdir -p backups
          BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
          cp -r backend/src "$BACKUP_DIR/backend_src"
          cp -r frontend/src "$BACKUP_DIR/frontend_src"
          echo "Backup created: $BACKUP_DIR"
```

#### ۳.۲. Feature Branch Workflow
```bash
# scripts/create-feature-branch.sh
#!/bin/bash

if [ -z "$1" ]; then
    echo "Usage: $0 <feature-name>"
    exit 1
fi

FEATURE_NAME=$1
BRANCH_NAME="feature/$FEATURE_NAME"

echo "🌟 Creating feature branch: $BRANCH_NAME"

# Create and switch to feature branch
git checkout -b "$BRANCH_NAME"

# Create feature branch specific .gitignore
cat > .gitignore-feature << EOF
# Feature branch specific ignores
*.feature-log
temp-*
draft-*
EOF

echo "✅ Feature branch '$BRANCH_NAME' created successfully!"
echo "📋 Remember to:"
echo "   1. Test your changes thoroughly"
echo "   2. Run health-check.sh"
echo "   3. Create a pull request to master"
echo "   4. Get code review before merging"
```

### لایه ۴: Automated Monitoring (نظارت خودکار)

#### ۴.۱. System Monitor Script
```bash
#!/bin/bash
# scripts/monitor-system.sh

LOG_FILE="logs/monitor-$(date +%Y%m%d).log"
echo "📊 Morabbi System Monitor - $(date)" >> "$LOG_FILE"

# Monitor API health
echo "API Health Check:" >> "$LOG_FILE"
if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
    echo "✅ Backend healthy" >> "$LOG_FILE"
else
    echo "❌ Backend unhealthy" >> "$LOG_FILE"
fi

# Monitor database
echo "Database Check:" >> "$LOG_FILE"
cd backend
if dotnet ef database info >> "$LOG_FILE" 2>&1; then
    echo "✅ Database accessible" >> "$LOG_FILE"
else
    echo "❌ Database error" >> "$LOG_FILE"
fi

# Monitor frontend
echo "Frontend Check:" >> "$LOG_FILE"
cd ../frontend
if npm run build >> "$LOG_FILE" 2>&1; then
    echo "✅ Frontend build successful" >> "$LOG_FILE"
else
    echo "❌ Frontend build failed" >> "$LOG_FILE"
fi

# Monitor test results
echo "Test Results:" >> "$LOG_FILE"
cd ..
if dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal >> "$LOG_FILE" 2>&1; then
    echo "✅ All tests passed" >> "$LOG_FILE"
else
    echo "❌ Some tests failed" >> "$LOG_FILE"
fi

echo "Monitor log saved to: $LOG_FILE"
```

#### ۴.۲. Automated Backup System
```bash
#!/bin/bash
# scripts/automated-backup.sh

BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "🔄 Creating automated backup: $BACKUP_DIR"

# Backup source code
cp -r backend/src "$BACKUP_DIR/backend_src"
cp -r frontend/src "$BACKUP_DIR/frontend_src"

# Backup configuration
cp .gitignore "$BACKUP_DIR/"
cp README.md "$BACKUP_DIR/"

# Backup database schema
cd backend
dotnet ef migrations script > "$BACKUP_DIR/database_schema.sql"
cd ..

# Create backup manifest
cat > "$BACKUP_DIR/manifest.txt" << EOF
Automated Backup Manifest
========================
Created: $(date)
Backup ID: $(date +%s)
Branch: $(git branch --show-current)
Commit: $(git rev-parse HEAD)
Size: $(du -sh "$BACKUP_DIR" | cut -f1)
Files backed up:
  - backend/src/
  - frontend/src/
  - .gitignore
  - README.md
  - database_schema.sql
EOF

echo "✅ Automated backup completed: $BACKUP_DIR"

# Clean old backups (keep last 7 days)
find backups -type d -name "20*" -mtime +7 -exec rm -rf {} \;
echo "🧹 Cleaned old backups (kept last 7 days)"
```

---

## 🚀 پیاده‌سازی سیستم محافظت

### مرحله ۱: فعال‌سازی Git Hooks (۵ دقیقه)

```bash
# 1. ایجاد pre-commit hook
cat > .git/hooks/pre-commit << 'EOF'
#!/bin/bash
echo "🔍 Morabbi Guardian: Pre-commit checks starting..."

# Check for sensitive data
if git diff --cached --name-only | xargs grep -l 'password\|secret\|key' | grep -v 'appsettings\.Development\.json'; then
    echo "❌ Error: Sensitive data detected in commit!"
    exit 1
fi

# Check for database migrations
if git diff --cached --name-only | grep -E 'Migrations/.*\.cs$' | head -1; then
    echo "⚠️ Warning: Database migration files changed!"
    read -p "Continue? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo "✅ Pre-commit checks passed!"
EOF
chmod +x .git/hooks/pre-commit

# 2. ایجاد pre-push hook
cat > .git/hooks/pre-push << 'EOF'
#!/bin/bash
echo "🚀 Morabbi Guardian: Pre-push checks starting..."

# Run backend tests
cd backend
if dotnet test tests/EducationalPlatform.Morabbi.Tests --verbosity normal; then
    echo "✅ Backend tests passed"
else
    echo "❌ Backend tests failed!"
    exit 1
fi

# Check frontend build
cd ../frontend
if npm run build; then
    echo "✅ Frontend build passed"
else
    echo "❌ Frontend build failed!"
    exit 1
fi

echo "✅ All pre-push checks passed!"
EOF
chmod +x .git/hooks/pre-push

echo "✅ Git hooks activated successfully!"
```

### مرحله ۲: ایجاد پوشه ابزارها (۱۰ دقیقه)

```bash
# ایجاد پوشه scripts
mkdir -p scripts

# ایجاد health-check.sh
cat > scripts/health-check.sh << 'EOF'
#!/bin/bash
echo "🏥 Morabbi Health Check System"
echo "================================"

# Check backend health
echo "1. Checking backend health..."
if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
    echo "   ✅ Backend is healthy"
else
    echo "   ❌ Backend is unhealthy"
    exit 1
fi

# Check database connection
echo "2. Checking database connection..."
cd backend
if dotnet ef database info; then
    echo "   ✅ Database is accessible"
else
    echo "   ❌ Database connection failed"
    exit 1
fi

# Check frontend build
echo "3. Checking frontend build..."
cd ../frontend
if npm run build; then
    echo "   ✅ Frontend build successful"
else
    echo "   ❌ Frontend build failed"
    exit 1
fi

echo "✅ All health checks passed!"
EOF
chmod +x scripts/health-check.sh

# ایجاد safe-changes-check.sh
cat > scripts/safe-changes-check.sh << 'EOF'
#!/bin/bash
echo "🛡️ Morabbi Safe Changes Checker"
echo "=============================="

# Check for dangerous patterns
echo "1. Checking for dangerous patterns..."
DANGEROUS_PATTERNS=(
    "DROP TABLE"
    "DELETE FROM"
    "TRUNCATE TABLE"
    "ALTER TABLE.*DROP"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
    if git diff --name-only | xargs grep -l "$pattern" 2>/dev/null; then
        echo "   ⚠️ Warning: Found dangerous pattern '$pattern'"
        read -p "Continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
done

echo "✅ No dangerous changes detected!"
EOF
chmod +x scripts/safe-changes-check.sh

echo "✅ Scripts created successfully!"
```

### مرحله ۳: ایجاد سیستم پشتیبان (۵ دقیقه)

```bash
# ایجاد پوشه backups
mkdir -p backups

# ایجاد automated-backup.sh
cat > scripts/automated-backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "🔄 Creating automated backup: $BACKUP_DIR"

# Backup source code
cp -r backend/src "$BACKUP_DIR/backend_src"
cp -r frontend/src "$BACKUP_DIR/frontend_src"

# Backup configuration
cp .gitignore "$BACKUP_DIR/"
cp README.md "$BACKUP_DIR/"

# Create backup manifest
cat > "$BACKUP_DIR/manifest.txt" << EOF
Automated Backup Manifest
========================
Created: $(date)
Backup ID: $(date +%s)
Branch: $(git branch --show-current)
Commit: $(git rev-parse HEAD)
Size: $(du -sh "$BACKUP_DIR" | cut -f1)
EOF

echo "✅ Automated backup completed: $BACKUP_DIR"

# Clean old backups (keep last 7 days)
find backups -type d -name "20*" -mtime +7 -exec rm -rf {} \;
echo "🧹 Cleaned old backups"
EOF
chmod +x scripts/automated-backup.sh

echo "✅ Backup system created successfully!"
```

### مرحله ۴: ایجاد سیستم نظارت (۵ دقیقه)

```bash
# ایجاد پوشه logs
mkdir -p logs

# ایجاد monitor-system.sh
cat > scripts/monitor-system.sh << 'EOF'
#!/bin/bash
LOG_FILE="logs/monitor-$(date +%Y%m%d).log"
echo "📊 Morabbi System Monitor - $(date)" >> "$LOG_FILE"

# Monitor API health
echo "API Health Check:" >> "$LOG_FILE"
if curl -s http://localhost:3010/api/health | grep -q "status.*ok"; then
    echo "✅ Backend healthy" >> "$LOG_FILE"
else
    echo "❌ Backend unhealthy" >> "$LOG_FILE"
fi

# Monitor database
echo "Database Check:" >> "$LOG_FILE"
cd backend
if dotnet ef database info >> "$LOG_FILE" 2>&1; then
    echo "✅ Database accessible" >> "$LOG_FILE"
else
    echo "❌ Database error" >> "$LOG_FILE"
fi

echo "Monitor log saved to: $LOG_FILE"
EOF
chmod +x scripts/monitor-system.sh

echo "✅ Monitoring system created successfully!"
```

---

## 📋 چک‌لیست استفاده از سیستم محافظت

### قبل از هر تغییر:
- [ ] اجرای `scripts/health-check.sh` برای بررسی سلامت سیستم
- [ ] اجرای `scripts/safe-changes-check.sh` برای بررسی تغییرات خطرناک
- [ ] ایجاد بکاپ از وضعیت فعلی: `scripts/automated-backup.sh`

### حین تغییر:
- [ ] استفاده از branch جدید برای هر قابلیت: `scripts/create-feature-branch.sh feature-name`
- [ ] تست‌های واحد قبل از هر commit
- [ ] بررسی تغییرات با `git diff` قبل از commit

### بعد از تغییر:
- [ ] اجرای تست‌های کامل: `dotnet test` و `npm run build`
- [ ] بررسی سلامت API: `curl http://localhost:3010/api/health`
- [ ] ایجاد pull request و دریافت code review
- [ ] فقط پس از تأیید، merge به master

### نظارت مداوم:
- [ ] اجرای `scripts/monitor-system.sh` هر روز
- [ ] بررسی لاگ‌های سیستم در `logs/`
- [ ] بکاپ‌های خودکار در `backups/`

---

## 🎯 مزایای سیستم محافظت

### ۱. جلوگیری از خرابکاری
- بررسی خودکار تغییرات خطرناک قبل از commit
- محدودیت‌های روی تغییرات پایگاه داده
- تست خودکار قبل از push

### ۲. بازگشت‌پذیری
- بکاپ‌های خودکار و منظم
- snapshot‌های قبل از هر تغییر مهم
- قابلیت rollback سریع

### ۳. کنترل کیفیت
- تست‌های خودکار قبل از هر مرحله
- بررسی سلامت سیستم قبل از deploy
- code review الزامی

### ۴. نظارت مستمر
- مانیتورینگ خودکار وضعیت سیستم
- لاگ‌گیری کامل از تمام فعالیت‌ها
- هشدار برای مشکلات احتمالی

### ۵. توسعه ایمن
- امکان توسعه در branch های جداگانه
- تست‌های ایزوله برای هر قابلیت
- merge کنترل‌شده به master

---

## 🚨 حالا چه کنیم؟

### اقدامات فوری (همین الان):
1. **فعال‌سازی سیستم محافظت**: اجرای اسکریپت‌های بالا
2. **تست سیستم**: اجرای `scripts/health-check.sh`
3. **ایجاد بکاپ اولیه**: `scripts/automated-backup.sh`

### برنامه اجرا:
1. **هفته اول**: فعال‌ کامل سیستم محافظت
2. **هفته دوم**: تست‌های واقعی با سیستم جدید
3. **هفته سوم**: بهینه‌سازی و افزودن قابلیت‌های جدید

### اصول کلیدی:
- **همیشه قبل از تغییر، بکاپ بگیر**
- **تست‌ها را قبل از هر commit اجرا کن**
- **branch های جداگانه برای هر قابلیت**
- **code review الزامی قبل از merge**

این سیستم محافظت به ما اطمینان می‌دهد که پروژه مورابی در برابر خرابگری محافظت شده و هر تغییر با کنترل کامل انجام می‌شود.