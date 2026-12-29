# Production Status Report — Morabbi Platform

**Date:** 2026-12-27 (1405/10/06) — 17:45 UTC
**Server:** `wh035` / `45.159.112.150` (Plesk, Windows)
**API Base:** `https://api.nehzat128.ir/morabi`
**Frontend:** `https://app.nehzat128.ir/morabi/`
**Report type:** Read-only diagnostics (no changes made to server or repository)

---

## 1. Executive Summary

The Morabbi production system is **partially operational**. The API responds to health checks and a subset of endpoints, but **11 out of ~22 controllers are missing** from the deployed DLLs, causing those endpoints to return `404 Not Found`. The root cause is **truncated/incomplete DLL files** on the server — most critically `EducationalPlatform.Morabbi.Infrastructure.dll` which is only **16%** of its expected size.

Additionally, multiple suspicious files (`repair*.sql`, `*-broken.zip`, `webconfig-tripled.bak`) indicate that **an external process or person has been modifying the production server**, likely attempting repairs and deploying incomplete builds.

The local development environment (backend `:3010`, frontend `:4210`) is **fully functional** with all controllers loaded correctly.

---

## 2. Service Status Overview

| Component | Status | Details |
|---|---|---|
| **API** (`api.nehzat128.ir/morabi`) | 🟡 Partial | Health ✅ 200; many endpoints 404 |
| **Frontend** (`app.nehzat128.ir/morabi`) | 🟡 Operational | Angular SPA loads; SSO login works |
| **SSO (Otuh2 BFF)** | ✅ Working | Login via `api.nehzat128.ir/oauth` succeeds |
| **Database** (`lesson-planner` on `localhost\MSSQLSERVER2022`) | ✅ Reachable from server | Not reachable from external (port 1433 closed) |
| **Local backend** (`:3010`) | ✅ Healthy | All controllers loaded; DB `Morabbi_Dev` intact |
| **Local frontend** (`:4210`) | ✅ Healthy | Angular dev server running |

---

## 3. Root Cause: Truncated DLL Files on Production Server

### 3.1 DLL Size Comparison

| DLL | Server (bytes) | Local publish (bytes) | Ratio | Status |
|---|---|---|---|---|
| `EducationalPlatform.Morabbi.API.dll` | 142,848 | 271,872 | **52%** | 🔴 Truncated |
| `EducationalPlatform.Morabbi.Application.dll` | 174,080 | 251,904 | **69%** | 🔴 Truncated |
| `EducationalPlatform.Morabbi.Domain.dll` | 47,104 | 56,832 | **83%** | 🟡 Suspect |
| `EducationalPlatform.Morabbi.Infrastructure.dll` | 558,080 | 3,395,584 | **16%** | 🔴 Critically truncated |

### 3.2 File Timestamps on Server

| File | Last Modified |
|---|---|
| `EducationalPlatform.Morabbi.API.dll` | 2026-12-27 02:24 PM |
| `EducationalPlatform.Morabbi.Application.dll` | 2026-12-27 02:19 PM |
| `EducationalPlatform.Morabbi.Domain.dll` | 2026-12-25 11:20 PM |
| `EducationalPlatform.Morabbi.Infrastructure.dll` | 2026-12-27 02:13 PM |
| `EducationalPlatform.Morabbi.API.exe` | 2026-12-25 11:20 PM |
| `EducationalPlatform.Morabbi.API.deps.json` | 2026-12-25 11:20 PM |

**Observation:** The DLLs were modified on 2026-12-27 (today), suggesting a recent (incomplete) deployment. The `.exe` and `.deps.json` are from 2026-12-25, indicating a mismatched deployment.

### 3.3 Impact

Because `Infrastructure.dll` is only 16% of its expected size, **types and services defined in that assembly are missing at runtime**. ASP.NET Core's controller discovery fails to load controllers that depend on those types, resulting in `404` for their routes. Controllers whose dependencies happen to resolve correctly continue to work.

---

## 4. Endpoint Health Matrix

### 4.1 Working Endpoints (200 OK with valid JWT)

| Endpoint | Controller | Notes |
|---|---|---|
| `GET /api/health` | HealthController | Returns `{"status":"ok","service":"morabbi"}` |
| `GET /api/dashboard` | DashboardController | Returns user stats, reports, lesson plans |
| `GET /api/search?q=...` | SearchController | Full-text search across Quran/hadiths/books |
| `GET /api/books` | BooksController | Book library |
| `GET /api/hadiths` | TarbiyatiControllers | Hadith collection |
| `GET /api/quran-verses` | TarbiyatiControllers | Quran verses (6,236) |
| `GET /api/notifications` | NotificationController | User notifications |
| `GET /api/recognition` | RecognitionController | Recognitions/awards |
| `GET /api/branches` | BranchController | Branch list |
| `GET /api/maktabs` | MaktabController | Maktab (school) list |
| `GET /api/reports` | ReportController | Daily reports |
| `GET /api/people` | TarbiyatiControllers | People directory |
| `GET /api/attendance` | TarbiyatiControllers | Attendance records |
| `GET /api/sessions` | TarbiyatiControllers | Sessions |
| `GET /api/tasks` | TarbiyatiControllers | Tasks |
| `GET /api/daily-trackers` | TarbiyatiControllers | Daily trackers |
| `GET /api/methodologies` | TarbiyatiControllers | Tarbiyati methodologies |
| `GET /api/lesson-plans` | LessonPlanController | Lesson plans |
| `GET /api/analytics` | AnalyticsController | Analytics data |
| `GET /api/comments` | CommentsController | Returns 400 (route exists, bad request params) |
| `GET /api/evaluations` | EvaluationController | Returns 400 (route exists, bad request params) |
| `GET /api/auth/otuh2/callback` | Otuh2AuthController | SSO callback (200) |

### 4.2 Missing Endpoints (404 Not Found)

| Endpoint Pattern | Controller | First Commit (local) | Date Added |
|---|---|---|---|
| `/api/feedback/*` | FeedbackController | `4664569` | 2026-12-14 (Azar 14) |
| `/api/users/*` | UsersController | `6a63da6` | 2026-12-14 (Azar 14) |
| `/api/roles/*` | RolesController | `6d762c9` | 2026-12-20 (Azar 20) |
| `/api/academy/*` | AcademyController | `4d61f33` | 2026-12-19 (Azar 19) |
| `/api/admin/*` | AdminReferenceController | `44de106` | 2026-12-15 (Azar 15) |
| `/api/reference-books/*` | ReferenceBooksController | `a1c1b39` | 2026-12-16 (Azar 16) |
| `/api/training-report/*` | TrainingReportController | `c860b69` | 2026-12-14 (Azar 14) |
| `/api/internal/morabbi/*` | InternalMorabbiController | `0633c78` | 2026-12-13 (Azar 13) |
| `/api/policies/*` | PoliciesController | `3f7efb9` | 2026-12-13 (Azar 13) |
| `/api/push/*` | PushController | `d821708` | 2026-11-22 (Aban 1) |
| `/api/ai/*` | AiController | `e8104a3` | 2026-11-28 (Azar 7) |

### 4.3 Pattern Analysis

- **Working controllers** were all present in commit `d821708` (2026-11-22) or `e8104a3` (2026-11-28).
- **Missing controllers** were added **after 2026-12-13** (Azar 13), except `PushController` and `AiController` which existed earlier but depend on `Infrastructure.dll` types that are now missing.
- **Conclusion:** The deployed DLLs correspond to a build from **before 2026-12-13**, but with partial corruption from a failed/incomplete update on 2026-12-27.

---

## 5. Suspicious Files on Server

The following files were found in `httpdocs/api/` and indicate external intervention:

| File | Date | Size | Purpose (inferred) |
|---|---|---|---|
| `appsettings-broken.zip` | 2026-12-26 10:05 PM | 511 B | Backup of broken appsettings |
| `webconfig-broken.zip` | 2026-12-26 10:00 PM | 937 B | Backup of broken web.config |
| `webconfig-tripled.bak` | 2026-12-26 09:58 PM | 4,768 B | Tripled web.config (corruption) |
| `repair.sql` | 2026-12-27 02:06 PM | 730 B | UPDATE NationalId for 3 users |
| `repair-old.sql` | 2026-12-26 04:38 PM | 834 B | Old repair script |
| `repair-old2.sql` | 2026-12-27 05:57 AM | 427 B | Old repair script |
| `repair-old3.sql` | 2026-12-27 06:01 AM | 400 B | Old repair script |
| `repair-old4.sql` | 2026-12-27 06:04 AM | 184 B | Old repair script |
| `repair.sql.done` | 2026-12-26 04:57 PM | 1,406 B | Migration: TextAr/TextFa columns, TrainingLoop, migration history |

**`repair.sql` content:** Updates `NationalId` for 3 phone numbers (`09354132863`, `09192940959`, `09195197191`) and lists remaining users with empty NationalId.

**`repair.sql.done` content:** Renames `Text` → `TextAr` in `Morabbi_quran_verses` and `Morabbi_hadiths`, adds `TextFa` columns, adds `TrainingLoop` to users, and inserts migration history records.

**Assessment:** Someone has been manually repairing the database and attempting to fix configuration files. The `*-broken.zip` files suggest they backed up broken versions before making changes. The DLL truncation may be a side effect of these repair attempts (e.g., incomplete file uploads via FTP).

---

## 6. Server Configuration

### 6.1 `appsettings.Production.json`

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost\\MSSQLSERVER2022;Database=lesson-planner;User Id=nehzat;Password=Nehzat@128;TrustServerCertificate=True;MultipleActiveResultSets=true"
  },
  "PathBase": "/morabi",
  "Oidc": {
    "Authority": "https://api.nehzat128.ir/oauth"
  },
  "LocalAuth": {
    "Secret": "0faab5b078b681df7cac8a617620393dad8b9692c9ab09cc0747e55f29eac9238f23887d212128da465d526e5ddefffe"
  }
}
```

### 6.2 `web.config` (ASP.NET Core Module)

- **Process:** `dotnet .\EducationalPlatform.Morabbi.API.dll`
- **Hosting model:** `outofprocess`
- **Stdout logging:** Enabled (`.\logs\stdout`)
- **Environment variables:** Otuh2Bff settings (Authority, ClientId, ClientSecret, RedirectUri, FrontendCallbackUrl, FrontendLoginUrl)

### 6.3 Database

| Property | Value |
|---|---|
| Server | `localhost\MSSQLSERVER2022` (on the Plesk server) |
| Database | `lesson-planner` |
| Schema | `morabbi` |
| User | `nehzat` |
| External access (port 1433) | ❌ Closed (TCP test failed) |

### 6.4 Logs

- Location: `httpdocs/api/logs/`
- Format: `stdout_YYYYMMDDHHMMSS_PID.log`
- Activity: Continuous EF Core query logging (info level)
- Latest log: `stdout_20261227172252_120464.log` (2026-12-27 09:22 PM server time)
- Log shows active database queries (user lookups, branch joins, pending approvals)

---

## 7. Authentication Status

| Method | Status | Notes |
|---|---|---|
| **SSO (Otuh2 BFF)** | ✅ Working | Login via `5843615693` succeeds; JWT RS256 issued |
| **Local JWT** (`/api/auth/local`) | ⚠️ Unknown | Returns 405 on GET (expected); POST not tested from browser |
| **JWT validation** | ✅ Working | Dashboard returns 200 with SSO token |
| **`/api/users/me`** | ❌ 404 | UsersController not loaded |
| **`/api/roles/matrix`** | ❌ 404 | RolesController not loaded |

**Note:** The SSO token (`at+jwt`, RS256, `kid: N9Z0CFSHGNR8NNILL4T6DVUFUSE1PTRSOJNAW3J`) is validated correctly by the API. The `LocalAuth.Secret` in `appsettings.Production.json` is a 128-character hex string (HMAC-SHA512), which may conflict with the RS256 SSO token validation if both auth schemes are configured.

---

## 8. Local Environment Status (Laptop)

| Service | Port | Status | Details |
|---|---|---|---|
| **Backend** (`dotnet run`) | `:3010` | ✅ 200 | All controllers loaded; `/api/feedback/stats` returns 401 (auth required, not 404) |
| **Frontend** (`ng serve`) | `:4210` | ✅ 200 | Angular 21 dev server |
| **Database** | `Morabbi_Dev` | ✅ Intact | 1 feedback record (resolved), all tables present |

### 8.1 Local Feedback Data

| ID | Category | Status | Priority | Page | Date | Message |
|---|---|---|---|---|---|---|
| 8 | bug | resolved | normal | `/reports/1` | 2026-12-20 | Character corruption (`?` marks) in report title |

**Admin note:** "بررسی شد: عنوان در دیتابیس به‌صورت کاراکتر ? ذخیره شده بود (corruption تاریخی هنگام ساخت). مسیر فعلی ثبت فارسی سالم است. عنوان گزارش اصلاح شد."

**Resolution:** 2026-12-20 03:41 UTC by "مدیر سامانه" (< 1 hour response time).

### 8.2 Git State (Local)

| Property | Value |
|---|---|
| HEAD | `aab2eb3` — "تاپ‌بار: پیل نقش به‌جای منوی رمزآلود ⋮" (2026-12-24) |
| origin/master | `aab2eb3` (synced) |
| Latest tags | `v3.1.2`, `v3.1.1`, `v3.1.0` |
| Untracked files | `docs/GITLAB_ARCHITECTURE_PLAN.md`, `docs/SERVER_STATUS_REPORT_2026-12-26.md`, `in` |

---

## 9. Frontend State (Production)

- **URL:** `https://app.nehzat128.ir/morabi/`
- **Login:** SSO redirect to `api.nehzat128.ir/oauth/auth/login` works
- **Post-login:** Redirects to `#/dashboard` with user data in `localStorage`
- **User:** id=36, name="مدیر سیستم", role=admin, phone=`oidc-5843615693`
- **Feedback page:** Shows "بازخوردی با این فیلترها نیست" (empty) — because `/api/feedback` returns 404, the frontend interprets this as empty list
- **Navigation:** All menu items visible; pages that depend on missing controllers will show errors or empty states

---

## 10. Risk Assessment

| # | Risk | Severity | Likelihood | Impact |
|---|---|---|---|---|
| 1 | **Truncated DLLs** — 11 controllers missing | 🔴 Critical | Confirmed | Users cannot access feedback, user management, roles, academy, admin, policies, AI, push |
| 2 | **Infrastructure.dll at 16%** — runtime type resolution failures | 🔴 Critical | Confirmed | Cascading failures across dependent services |
| 3 | **External server modifications** — unknown actor deploying/repairing | 🟡 High | Observed | Unpredictable state; potential security concern |
| 4 | **Database manually modified** — `repair*.sql` scripts | 🟡 Medium | Observed | Data integrity risk; NationalId updates |
| 5 | **No external DB access** — port 1433 closed | 🟢 Low | By design | Limits remote diagnostics but is a security positive |
| 6 | **Mismatched deployment** — `.exe` from 12-25, `.dll` from 12-27 | 🟡 Medium | Observed | Potential runtime incompatibilities |

---

## 11. Recommended Actions

### Immediate (Critical)

1. **Redeploy correct DLLs** from `backend/publish/` (or a fresh `dotnet publish -c Release`) to the server via FTP or Plesk file manager.
   - Ensure all 4 `EducationalPlatform.Morabbi.*.dll` files are uploaded completely.
   - Verify file sizes match local publish output after upload.
   - Restart the application pool (Plesk → Recycle) or use `iisreset`.

2. **Verify deployment** by testing previously broken endpoints:
   - `GET /api/feedback` → should return 200 (with auth) or 401 (without auth), not 404
   - `GET /api/users/me` → should return 200 with valid JWT
   - `GET /api/roles/matrix` → should return 200

3. **Clean up suspicious files** after successful deployment:
   - Remove `repair*.sql`, `*-broken.zip`, `webconfig-tripled.bak` (or move to backup)
   - Keep `appsettings.Production.json` and `web.config` as-is (they appear correct)

### Short-term (High)

4. **Investigate the external actor** modifying the server:
   - Check Plesk access logs
   - Check FTP upload history
   - Determine if this is a known team member or unauthorized access

5. **Implement proper deployment pipeline** (see `docs/GITLAB_ARCHITECTURE_PLAN.md`):
   - Automated build + test + deploy
   - Eliminate manual FTP uploads
   - Add health check + rollback on failure

6. **Add monitoring:**
   - Health check endpoint monitoring (e.g., UptimeRobot)
   - DLL file size verification after deployment
   - Alert on 404 spikes for known endpoints

### Medium-term

7. **Database backup strategy:**
   - Regular backups of `lesson-planner` database
   - Test restore procedures
   - Document schema migrations

8. **Security audit:**
   - Review all `repair*.sql` scripts for unintended changes
   - Verify no unauthorized data access occurred
   - Rotate database password if compromise suspected

---

## 12. Appendix: Diagnostic Commands Used

All diagnostics were **read-only**. No files were created, modified, or deleted on the production server.

### FTP Listing (PowerShell)
```powershell
$cred = New-Object System.Net.NetworkCredential('username','password')
$req = [System.Net.FtpWebRequest]::Create("ftp://45.159.112.150/httpdocs/api")
$req.Method = [System.Net.WebRequestMethods+Ftp]::ListDirectoryDetails
$req.Credentials = $cred
$resp = $req.GetResponse()
# ... read response stream
```

### Endpoint Testing (Browser JavaScript)
```javascript
const token = localStorage.getItem('morabbi_token');
const resp = await fetch('https://api.nehzat128.ir/morabi/api/feedback', {
  headers: { 'Authorization': 'Bearer ' + token }
});
// Returns: 404
```

### Local Login (PowerShell)
```powershell
$body = '{"phone":"09120000001","password":"password123"}'
$login = Invoke-RestMethod -Uri "http://localhost:3010/api/auth/local" -Method POST -Body $body -ContentType "application/json"
# Returns: 200 with token
```

---

**Report generated:** 2026-12-27 17:45 UTC
**Generated by:** OpenCode diagnostic session (read-only)
**Next review:** After redeployment and verification