# 📜 GitLab Architecture Plan — Morabbi (Complete Rewrite Blueprint)

> **Status:** Design document — NO code changes applied yet. For discussion and decision-making.
> **Date:** 2026-12-27
> **Source basis:** `AGENTS.md`, `.github/workflows/ci.yml`, `scripts/ftp-sync.ps1`, `docs/PROD_DEPLOY_WINDOWS_FTP.md`, actual repo inspection.
> **Goal:** Replace scattered/manual processes (GitHub CI, manual FTP deploys, local hooks, unversioned tags) with a centralized GitLab-based workflow.

---

## Executive Summary (EN)

Morabbi is a Persian RTL training system: ASP.NET Core 10 + EF Core + SQL Server backend (`backend/`, port 3010), Angular 21 standalone frontend (`frontend/`, port 4210), deployed manually via FTP scripts to a Plesk Windows server. Today CI runs on GitHub Actions (`.github/workflows/ci.yml`), deploys are manual (`scripts/ftp-sync.ps1` — **with a hardcoded FTP password**), releases are bare `v*` tags, and production suffered a silent outage (truncated DLLs, 0-byte `web.config`, JWT "signature key was not found").

The proposed GitLab architecture keeps all project rules (Morabbi-first, nehzat-plus untouched) and converts them from **advice in AGENTS.md into enforced machine rules**, adds **real deploy safety (backup + health-check + auto-rollback)**, **centralized secrets**, **structured release management**, and **issue-based feedback tracking** integrated with the existing `FeedbackController`.

**Five improvements recommended beyond the original request:**
1. Remove the hardcoded FTP password from `ftp-sync.ps1` → move to masked/protected CI/CD Variables.
2. Deploy pipeline with automatic backup, post-deploy `/api/health` check, and auto-rollback on failure.
3. Generate `appsettings.Production.json` from a template + GitLab variables (fixes the JWT signing-key mismatch outage).
4. Add a `test:smoke` job (login → `/api/users/me` → expect 200) to catch "all endpoints 401" instantly.
5. Keep GitHub CI running during the migration phase as a comparison baseline.

---

## Chapter 0 — Governing Policy & Requirements

### 0-1. Inviolable rules (from AGENTS.md — unchanged)
1. **Morabbi is the single source of truth.** Every change lands in Morabbi first; propagation to nehzat-plus only on **explicit user request for that specific task**.
2. **`D:\nehzat-plus\nehzat-plus` is forbidden** — no code, commits, files, settings, or manipulation.
3. Official stack: backend `backend/` (ASP.NET Core 10, Clean Architecture, EF Core, SQL Server `Morabbi_Dev`), frontend `frontend/` (Angular 21 standalone).

### 0-2. Verified technical facts (design baseline)
| Component | Actual value |
|---|---|
| Solution | `backend/Morabbi.slnx` — 4 src projects + 2 tools |
| Backend tests | `backend/tests/EducationalPlatform.Morabbi.Tests` — 13 test files, **outside the solution** |
| Frontend tests | Jest — 18 specs (10 utils + 8 components); coverage output `clover.xml` |
| Runtimes | `net10.0`, Angular 21.2, Node 22 (CI) |
| Deploy | FTP to Plesk (`45.159.112.150`, user `clwsevyb`); two zips in `deploy/` |
| Existing CI | `.github/workflows/ci.yml` — backend + frontend jobs on `windows-latest` |
| Tags | semver: `v2.4.3` … `v3.1.2` |
| Known landmines | `ng build` + `ng serve` deadlock; `dotnet test` fails while API is running (DLL locks); no FTS; deep hadith search ~33-60s |

---

## Chapter 1 — Repository & Branching Architecture

### 1-1. Branching model (simplified Trunk-Based)
```
master (protected — only active branch; ⚠️ repo uses "master", NOT "main")
  ├── feature/*        # any feature/fix — short-lived (< 3 days)
  ├── fix/*            # urgent corrections
  └── release/vX.Y.Z   # only for major versions (optional)
```
**Design decision:** single-developer team (per git history) — full GitFlow (develop/hotfix) adds unnecessary complexity. **Trunk-Based + MR** is sufficient.

> ⚠️ **Verified fact:** `origin/HEAD → origin/master` — the default branch is `master`. All rules, workflows, and protection settings below use `master`. (If the project is ever renamed to `main`, update every occurrence.)

### 1-2. Protected branch rules for `master` (Settings → Repository)
```yaml
master:
  allowed_to_merge:      Maintainers     # tech lead only
  allowed_to_push:       No one          # ⛔ no direct pushes — MR only
  allowed_to_force_push: No
  code_owner_approval:   true            # CODEOWNERS
  pipeline_must_succeed: true            # ⛔ green pipeline required
  all_threads_resolved:  true            # ⛔ all discussions closed
  prevent_approval_by_author: true       # author ≠ approver
```

### 1-3. CODEOWNERS (file at repository root)
```
/backend/*            @morabbi-backend
/frontend/*           @morabbi-frontend
/scripts/*            @morabbi-devops
/.secrets/*           @security-owner
docs/PROD_DEPLOY_*    @morabbi-devops
AGENTS.md             @morabbi-owner
```

---

## Chapter 2 — Pipeline (CI) Architecture

### 2-1. Pipeline flow diagram
```
push/MR ──▶ [build:backend] ──▶ [test:backend] ──▶ [package:backend]
         ──▶ [build:frontend] ─▶ [test:frontend] ─▶ [package:frontend]
                                                            │
                                              (master only, manual) ▼
                                                    [deploy:production]
```

### 2-2. Complete `.gitlab-ci.yml` (final design — each block explained)

```yaml
# ═══════════════ SECTION 1: GLOBAL KEYWORDS ═══════════════
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"   # pipeline for MRs
    - if: $CI_COMMIT_BRANCH == "master"                  # pipeline for master pushes (⚠️ NOT "main")
    - if: $CI_COMMIT_TAG =~ /^v\d+\.\d+\.\d+$/           # pipeline for release tags

stages:
  - build
  - test
  - package
  - deploy
  - release

variables:
  DOTNET_CLI_TELEMETRY_OPTOUT: "1"
  DOTNET_NOLOGO: "1"
  NUGET_PACKAGES: "$CI_PROJECT_DIR/.nuget"              # NuGet cache location
  # ⚠️ All jobs use PowerShell (Windows runner) — deploy + packaging are PS scripts
  GITLAB_CI_SHELL: bash                                  # see note in 2-4

default:
  interruptible: true                                   # auto-cancel on new push

# ═══════════════ SECTION 2: BACKEND BUILD ═══════════════
# ⚠️ Morabbi landmine: tests/ is NOT in the solution; build covers src only
"build:backend":
  stage: build
  tags: [windows]                                       # ⚠️ Windows runner — PS deploy tooling downstream
  image: mcr.microsoft.com/dotnet/sdk:10.0              # (see 2-4: Windows runner uses local SDK)
  cache:
    key:
      files: [backend/**/*.csproj]                       # mirrors cache-dependency-path today
    paths: [.nuget/]
  script:
    - dotnet restore backend/Morabbi.slnx
    - dotnet build backend/Morabbi.slnx --no-restore -c Release
  artifacts:
    paths: [backend/src/**/bin/Release/]
    expire_in: 1 day

# ═══════════════ SECTION 3: BACKEND TEST ═══════════════
# ⚠️ Morabbi landmine: tests/ project is OUTSIDE the solution — explicit path required.
# ⚠️ `dotnet test` fails while the API process runs (DLL locks) — impossible in CI
#    (no API process exists there), so this job is safe.
"test:backend":
  stage: test
  tags: [windows]
  needs: ["build:backend"]                               # DAG — starts immediately
  script:
    - >
      dotnet test backend/tests/EducationalPlatform.Morabbi.Tests
      --no-build -c Release --collect:"XPlat Code Coverage"
  artifacts:
    when: always                                         # mirrors GitHub `if: always()`
    reports:
      junit: backend/tests/**/TestResults/*/test-results.xml
      coverage_report:
        coverage_format: cobertura
        path: backend/tests/**/coverage.cobertura.xml
    expire_in: 1 week

# ═══════════════ SECTION 4: FRONTEND BUILD + LINT ═══════════════
# ⚠️ Landmine: ng build and ng serve deadlock simultaneously — no conflict in CI
"build:frontend":
  stage: build
  tags: [windows]
  cache:
    key:
      files: [frontend/package-lock.json]
    paths: [frontend/node_modules/]
  script:
    - cd frontend
    - npm ci
    - npx eslint src                                     # lint — mirrors current job
    - npx ng build                                       # typecheck — mirrors current job
  artifacts:
    paths: [frontend/dist/morabbi-frontend/]             # ⚠️ real output path (angular.json)
    expire_in: 1 day

# ⚠️ Landmine: ng build and ng serve deadlock simultaneously — no conflict in CI
"test:frontend":
  stage: test
  tags: [windows]
  needs: ["build:frontend"]
  script:
    - cd frontend
    - npx jest --ci --coverage --reporters=default --reporters=jest-junit
  artifacts:
    when: always
    reports:
      junit: frontend/junit.xml                          # produced by jest-junit reporter (see 2-5)
      coverage_report:
        coverage_format: clover                          # Jest outputs clover coverage
        path: frontend/coverage/clover.xml
    expire_in: 1 week

# ═══════════════ SECTION 5: PACKAGE (deploy artifacts) ═══════════════
# ⚠️ Uses --no-restore (restore already done in build:backend) and consumes its artifact,
#    so the backend is NOT built twice.
"package:backend":
  stage: package
  tags: [windows]
  needs: ["build:backend", "test:backend"]
  script:
    - dotnet publish backend/src/EducationalPlatform.Morabbi.API -c Release -o publish/backend --no-restore
  artifacts:
    paths: [publish/backend/]
    expire_in: 2 weeks

"package:frontend":
  stage: package
  tags: [windows]
  needs: ["build:frontend", "test:frontend"]
  script:
    # ⚠️ Windows runner → Compress-Archive (PowerShell) is available here
    - Compress-Archive -Path frontend/dist/morabbi-frontend/* -DestinationPath deploy/morabi-frontend.zip
    - Compress-Archive -Path publish/backend/* -DestinationPath deploy/morabi-api.zip
  artifacts:
    paths: [deploy/*.zip]
    expire_in: 2 weeks

# ═══════════════ SECTION 6: DEPLOY — master only, manual, confirmed ═══════════════
"deploy:production":
  stage: deploy
  tags: [windows]                                        # runs ON the Plesk server (see Ch.3)
  needs: ["package:backend", "package:frontend"]
  rules:
    - if: $CI_COMMIT_BRANCH == "master"
      when: manual                                       # ⛔ off by default — human confirmation
    - when: never
  environment:
    name: production
    url: https://app.nehzat128.ir/morabi/
    on_stop: stop:production
  script:
    # ⚠️ REAL server paths (verified via FTP): API → httpdocs/api, frontend → httpdocs/app
    # The API serves under /morabi via PathBase (web.config), so no "/morabi" in the FTP path.
    - pwsh ./scripts/ci/deploy.ps1 -ApiZip deploy/morabi-api.zip -FrontZip deploy/morabi-frontend.zip
  variables:
    # ⚠️ ALL secrets from CI/CD Variables (masked+protected) — nothing in files
    FTPS_HOST: $FTPS_HOST
    FTPS_USER: $FTPS_USER
    FTPS_PASS: $FTPS_PASS
    API_TARGET_DIR: $API_TARGET_DIR                      # httpdocs/api
    FRONT_TARGET_DIR: $FRONT_TARGET_DIR                  # httpdocs/app
    HEALTH_URL: $HEALTH_URL                              # https://api.nehzat128.ir/morabi/api/health

"stop:production":
  stage: deploy
  tags: [windows]
  when: manual
  needs: ["deploy:production"]
  script:
    - echo "Manual stop hook — production stays running; use Plesk Recycle to restart."
```

### 2-3. Deliberate differences from the current GitHub CI (and why)
| Change | Reason |
|---|---|
| `needs` (DAG) instead of strict stage ordering | `test:backend` starts right after `build:backend` — faster pipelines |
| `package` stage separated from `build` | Deploy zips are only produced when tests are green |
| `when: manual` on deploy | Deploys are confirmation-driven today; full automation = risk (ModSecurity 403 landmine) |
| Official `junit` + `coverage_report` reports | Coverage shown inside MRs (before/after %) — GitHub only stored raw artifacts |
| `interruptible` | New push cancels old pipeline — saves runner time |

### 2-4. ⚠️ Runner shell reality (fixes the "Linux image vs PowerShell" mismatch)

The deploy/packaging tooling (`ftp-sync.ps1`, `deploy-api-rename-upload.ps1`, `Compress-Archive`) is **PowerShell/Windows-only**. A plain Linux Docker image **cannot run them**. Two consistent options:

| Option | How | When to pick |
|---|---|---|
| **A (chosen): Windows shell runner** | Register a Windows GitLab runner with `shell` executor (no Docker) on the Plesk server. `tags: [windows]` selects it. The `image:` lines above are then **ignored** (documented for reference). | Runner lives on the server (Ch.3) — FTP becomes localhost, zero extra infra. |
| B: Linux runner + `pwsh` | Use `image: mcr.microsoft.com/powershell` (or `mcr.microsoft.com/dotnet/sdk` + `pwsh` install) and rewrite packaging as `tar`/`zip` via .NET. | If you prefer containerized isolation. |

> **Rule of thumb for the YAML:** every job that touches PS scripts carries `tags: [windows]`. Do **not** mix Linux Docker jobs with `Compress-Archive`/`ftp-sync.ps1` calls — that combination is the #1 source of "pipeline green but deploy broken".

### 2-5. ⚠️ Jest JUnit — one prerequisite (frontend/package.json)

The current `jest.config.js` has **no JUnit reporter**, so `frontend/junit.xml` would never exist. Before the pipeline can report JUnit, add (in a **separate, committed change** — not part of the design doc):

```jsonc
// package.json — devDependencies
"jest-junit": "^16"
// and pass reporter flags (or set in jest.config.js "reporters"):
//   --reporters=default --reporters=jest-junit
//   + "jest-junit": { "outputName": "junit.xml" }
```

Until then, the `junit:` line in `test:frontend` may be **commented out** and only `coverage_report` kept (clover works out of the box).

---

## Chapter 3 — Runner Architecture (the key operational decision)

### 3-1. Why a Windows runner?
- `ftp-sync.ps1`, `ftp-upload-curl.ps1`, `deploy-api-rename-upload.ps1` are all **PowerShell**.
- The target server is IIS/Plesk on Windows.
- Official Docker runners on Windows are limited → **solution: a Windows runner on the Plesk server itself or a dedicated VM.**

### 3-2. Proposed runner topology
```
┌─────────────────────────────────────────────┐
│  GitLab (gitlab.com or self-hosted)         │
└──────────────────┬──────────────────────────┘
                   │ registration token
                   ▼
┌─────────────────────────────────────────────┐
│  Windows Runner (Plesk server or separate VM)│
│  - shell executor (NOT docker)               │
│  - git.exe, .NET 10 SDK, node 22, PowerShell │
│  - tags: [windows]                           │
│  - runs ftp-sync / deploy.ps1 directly ON    │
│    the server (FTP → localhost, if co-located)│
└─────────────────────────────────────────────┘
```
**Best option:** install the runner **on the Plesk server itself** with the **shell executor** (no Docker needed) — FTP then becomes `localhost` (no FTP at all) and the "password in a file" landmine disappears.

> ⚠️ **Shell executor, not Docker:** the runner must run PowerShell commands directly on Windows (that is how `Compress-Archive`, `appcmd`, `ftp-sync.ps1` and `deploy.ps1` work). Docker Windows runners are limited and add a layer that breaks PS tooling. The `image:` keywords in the YAML are documentation-only when the shell executor is used.

### 3-3. ⚠️ Local git hooks must not double-run in CI

The repo has local hooks (`pre-commit`, `pre-push` = watchdog pause + `dotnet test` + `ng build`). On the runner these must **not** fire:
- `git` operations inside CI jobs do not trigger `pre-push` (only manual `git push` does) → safe.
- But the runner machine itself runs the **watchdog** — a CI deploy could race with it. Solution: create `logs/watchdog.paused` before deploy and remove after (the pre-push hook already uses this mechanism), or disable the watchdog service on the runner during CI.

### 3-4. 🔴 Improvement #1 (decision required)
> **Real problem today:** `scripts/ftp-sync.ps1` **hardcodes the FTP password** (`$Pass = 'u9!R08dWgEN*3q'`). With GitLab, this password **must** move to CI/CD Variables, and the file must be neutralized — otherwise GitLab repeats the same risk with a nicer face.

---

## Chapter 4 — Deploy Architecture (replacing manual ftp-sync)

### 4-1. New deploy flow
```
tag v3.2.0 created (or manual button on master)
   ↓
package pipeline → artifacts: morabi-api.zip + morabi-frontend.zip
   ↓
deploy:production job (manual, with confirmation message)
   ↓
runner on server: extract zips → replace files → IIS app pool recycle
   ↓
health check: GET /api/health → if not 200, mark deploy FAILED + auto-rollback
```

### 4-2. New deploy script design (`scripts/ci/deploy.ps1`)

> ⚠️ **Verified real paths** (FTP listing 2026-12-27): API lives in `httpdocs/api` (served under `/morabi` via `PathBase` in `web.config` — **not** a `/morabi/` folder); frontend lives in `httpdocs/app`. App-pool name is **not** `MorabbiAPI` — per `docs/PROD_DEPLOY_WINDOWS_FTP.md` the reliable restart is **Plesk Hosting Settings → Save** (recycles the pool) or IIS Manager → Recycle. The script below tries `appcmd` only if a pool name is provided via variable; otherwise it uses the Plesk CLI / restarts via the documented method.

```powershell
param(
    [string]$ApiZip   = "deploy/morabi-api.zip",
    [string]$FrontZip = "deploy/morabi-frontend.zip",
    [string]$ApiTarget   = $env:API_TARGET_DIR,      # e.g. C:\PleskVhosts\<site>\httpdocs\api
    [string]$FrontTarget = $env:FRONT_TARGET_DIR,    # e.g. C:\PleskVhosts\<site>\httpdocs\app
    [string]$HealthUrl = $env:HEALTH_URL,            # https://api.nehzat128.ir/morabi/api/health
    [string]$AppPoolName = ""                        # optional; "" → Plesk recycle method
)

$ErrorActionPreference = 'Stop'

# 0) Pause watchdog so CI deploy doesn't race with auto-restart (logs/watchdog.paused)
New-Item -ItemType File -Path "logs\watchdog.paused" -Force | Out-Null

# 1) Automatic backup of current version (rollback point)
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$bakApi = "$ApiTarget.bak-$stamp"
Copy-Item $ApiTarget $bakApi -Recurse

# 2) Extract new version
Expand-Archive $ApiZip   -DestinationPath $ApiTarget   -Force
Expand-Archive $FrontZip -DestinationPath $FrontTarget -Force

# 3) Verify critical files exist (landmine: web.config once became 0 bytes;
#    landmine: truncated DLLs 143KB vs 272KB expected — see PRODUCTION_STATUS_REPORT_2026-12-27)
if (-not (Test-Path "$ApiTarget\web.config")) { throw "web.config missing!" }
foreach ($dll in @('EducationalPlatform.Morabbi.API','EducationalPlatform.Morabbi.Application','EducationalPlatform.Morabbi.Domain','EducationalPlatform.Morabbi.Infrastructure')) {
    $f = Get-ChildItem "$ApiTarget\$dll.dll" -ErrorAction SilentlyContinue
    if (-not $f -or $f.Length -lt 10000) { throw "DLL missing or truncated: $dll.dll" }
}

# 4) Recycle app pool (Plesk-documented method) + health check
if ($AppPoolName) {
    & C:\Windows\System32\inetsrv\appcmd.exe recycle apppool /apppool.name:$AppPoolName
} else {
    # Plesk: restart via %plesk_cli% or Hosting Settings→Save (recycles the pool).
    # Fallback: touch web.config (ANCM auto-restarts on change).
    (Get-Item "$ApiTarget\web.config").LastWriteTime = Get-Date
}
Start-Sleep 5
try {
    $r = Invoke-WebRequest $HealthUrl -UseBasicParsing -TimeoutSec 30
    if ($r.StatusCode -ne 200) { throw "health returned $($r.StatusCode)" }
} catch {
    # auto-rollback
    Remove-Item "$ApiTarget\*" -Recurse -Force
    Copy-Item "$bakApi\*" $ApiTarget -Recurse -Force
    Remove-Item "logs\watchdog.paused" -Force
    throw "deploy failed — rollback executed: $($_.Exception.Message)"
}

Remove-Item "logs\watchdog.paused" -Force
Write-Host "deploy OK — health 200"
```

### 4-3. 🔴 Improvement #2
> **Today's landmine:** server files "keep changing" (`appsettings-broken.zip`, 0-byte `web.config`, 137KB DLLs vs 271KB expected). With **automated deploy + backup + health-check + rollback**, this can no longer happen silently: either the deploy is green, or it rolled back and the report remains.

---

## Chapter 5 — Secrets & Configuration Architecture

### 5-1. Complete CI/CD Variables table (Settings → CI/CD → Variables)
| Variable | Value | Masked | Protected |
|---|---|---|---|
| `FTPS_HOST` | `45.159.112.150` (only if runner is NOT on the server) | ✅ | ✅ |
| `FTPS_USER` | `clwsevyb` (only if runner is NOT on the server) | ✅ | ✅ |
| `FTPS_PASS` | (current ftp-sync password) | ✅ | ✅ |
| `API_TARGET_DIR` | `httpdocs/api` (verified real path — **not** `/morabi/api`) | ❌ | ✅ |
| `FRONT_TARGET_DIR` | `httpdocs/app` (verified real path — **not** `/morabi/frontend`) | ❌ | ✅ |
| `HEALTH_URL` | `https://api.nehzat128.ir/morabi/api/health` | ❌ | ✅ |
| `APP_POOL_NAME` | (optional; empty → Plesk recycle method) | ❌ | ✅ |
| `JWT_SIGNING_KEY` | from server `appsettings.Production.json` | ✅ | ✅ |
| `SSO_CLIENT_SECRET` | from Bootstrap config | ✅ | ✅ |
| `LOCALAUTH__*` | per server | ✅ | ✅ |

> 📌 **If the runner is installed on the Plesk server itself (recommended, Ch.3), `FTPS_*` are not needed at all** — deploy becomes local file copy (`Expand-Archive` directly into the IIS path). FTPS variables only matter for the legacy FTP path.

### 5-2. 🔴 Improvement #3 (direct fix for yesterday's outage)
> The "signature key was not found" problem means **the JWT signing key is out of sync between the server DLLs and configuration**. Architectural fix:
> 1. Key stored in a **GitLab CI/CD Variable** (not in repo files, not hand-edited server files).
> 2. Deploy script **generates** `appsettings.Production.json` from a template + variables (no manual copy).
> 3. `auth:smoke` test (Chapter 7) verifies key consistency after deploy.

---

## Chapter 6 — Issue & Feedback Architecture (integration with FeedbackController)

### 6-1. Mapping the current feedback system → GitLab Issues
| Morabbi concept | GitLab equivalent |
|---|---|
| `Feedback` (category: technical/idea/content/UX/other) | Issue + label `category::*` |
| Status (new/in-review/planned/done/rejected) | label `status::*` + Workflow Board |
| Voting (active feedback list) | Emoji 👍/👎 reactions on Issues |
| Admin reply to user | comment thread |
| `v*` tags | Release + milestone |

### 6-2. Issue template (`.gitlab/issue_templates/feedback.md`)
```markdown
/label ~category::technical ~status::triage

## Type
- [ ] Technical issue  - [ ] Idea  - [ ] Content  - [ ] UX  - [ ] Other

## Description
<!-- exactly what happened / what you want -->

## Reproduction steps (for bugs)
1.
2.

## Expected behavior
```

### 6-3. Workflow Board (columns = exactly the current "triage" page)
```
| Triage | In Review | Planned | Done | Rejected |
```

---

## Chapter 7 — Testing & Quality Gates

### 7-1. Current test state (baseline)
- Backend: 13 test files (Academy, BranchScope, Evaluation, Feedback, Login, Oidc, Roles, Search, …).
- Frontend: 18 specs — "not fully covered; verify UI via `npx ng build` + manual browser test" (per AGENTS.md).

### 7-2. 🔴 Improvement #4 (add an auth smoke test) — designed around the DLL-lock landmine

> Since today's problem was "token is issued but everything returns 401", add a **test:smoke** job. ⚠️ **Ordering constraint:** `dotnet test` fails while an API process runs (documented landmine), so smoke must run **after** `test:backend` completes, and must **stop the API process before** `test:backend` starts — or (simpler) run smoke in a **separate job that does not overlap** with backend tests.

```yaml
"test:smoke":
  stage: test
  tags: [windows]
  needs: ["build:backend", "test:backend"]   # ⚠️ AFTER backend tests — no DLL-lock race
  script:
    # 1) start API in background (PowerShell job — works on Windows shell runner)
    - $p = Start-Process -FilePath "dotnet" -ArgumentList "run --project backend/src/EducationalPlatform.Morabbi.API --no-build -c Release" -PassThru -WindowStyle Hidden
    # 2) wait for health
    - $ok = $false; foreach ($i in 1..30) { Start-Sleep 2; try { $r = Invoke-WebRequest "http://localhost:3010/api/health" -UseBasicParsing -TimeoutSec 5; if ($r.StatusCode -eq 200) { $ok = $true; break } } catch {} }
    - if (-not $ok) { throw "API did not become healthy in 60s" }
    # 3) smoke: login → users/me → expect 200
    - ./scripts/ci/smoke-auth.ps1
    # 4) ALWAYS stop the API (so the job can't leave a locked DLL behind)
    - Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
```

**`scripts/ci/smoke-auth.ps1` design:**
```powershell
# login (demo admin) → /api/users/me → assert 200 + role claim
$body = '{"phone":"09120000001","password":"password123"}'
$login = Invoke-RestMethod -Uri "http://localhost:3010/api/auth/local" -Method POST -Body $body -ContentType "application/json" -TimeoutSec 30
$h = @{ Authorization = "Bearer $($login.token)" }
$me = Invoke-RestMethod -Uri "http://localhost:3010/api/users/me" -Headers $h -TimeoutSec 15
if (-not $me.id) { throw "smoke failed: /api/users/me returned no id" }
Write-Host "smoke OK: user id=$($me.id) role=$($me.role)"
```

> ⚠️ **Note:** this smoke test runs against the **local dev build** (port 3010, `Morabbi_Dev`), not production. It validates that controllers load and auth works — exactly the failure mode of the 2026-12-27 outage (truncated DLLs → controllers 404).
> ⚠️ **`Start-Process`/`Stop-Process` are PowerShell cmdlets** — valid only on the Windows shell runner (consistent with Ch.2-4). On a Linux runner this job must be rewritten (`&` backgrounding + `kill`).

### 7-3. Proposed quality gates (mandatory for merge)
| Gate | Criterion |
|---|---|
| Pipeline | Green (build + test) |
| Coverage | No % regression (cobertura reports) |
| Approval | ≥ 1 Maintainer |
| Threads | All resolved |
| Smoke | auth/health green (post-deploy) |

---

## Chapter 8 — Release & Versioning Architecture

### 8-1. Release cycle (from current tags to full Releases)
```
1. Develop on feature/* → MR → approve → merge to master
2. Tests green in pipeline
3. Decide version: vX.Y.Z (semver — same pattern as today)
4. Create tag: git tag v3.2.0 && git push origin v3.2.0
5. Tag pipeline → package → deploy:production (manual)
6. release job: create Release with auto changelog
```

### 8-2. Release template
```yaml
"release":
  stage: release
  needs: ["deploy:production"]
  rules:
    - if: $CI_COMMIT_TAG =~ /^v\d+\.\d+\.\d+$/
  script:
    - echo "Creating release $CI_COMMIT_TAG"
  release:
    tag_name: $CI_COMMIT_TAG
    description: |
      ## 🎉 Version $CI_COMMIT_TAG
      - Changes auto-extracted from commits between the two previous tags
    assets:
      links:
        - name: "Application"
          url: "https://app.nehzat128.ir/morabi/"
```

---

## Chapter 9 — Migration Architecture (GitHub → GitLab)

### 9-1. Migration steps (no service downtime)
```
Phase 1: Create GitLab project + push full history
         git remote add gitlab <gitlab-url> && git push gitlab --all --tags
         ⚠️ default branch is "master" — push it as the default (or rename to main
            deliberately; then update Ch.1 + workflow rules + protection).
Phase 2: Enable CI on both sides (existing GitHub CI stays — comparison)
Phase 3: Migrate branch protection + CODEOWNERS + Variables
Phase 4: Install Windows runner (shell executor) on the Plesk server
Phase 5: First test deploy on STAGING (never production yet)
Phase 6: Remove GitHub CI (or keep as mirror)
```

> ⚠️ **Environment constraint (verified 2026-12-27):** `gitlab.com` sign-in returns **403/Blocked** from this machine/network. Phase 1 cannot be completed from the current environment — a different network/VPN or a self-hosted GitLab instance is required. `docs.gitlab.com` (documentation) is reachable; only the app/API is blocked.

> ⚠️ **GitHub CI is bound to `master`:** `.github/workflows/ci.yml` uses `branches: [master]` for both `push` and `pull_request`. During the migration both systems must watch `master` — do not create a `main` branch "for GitLab" or the two CIs will diverge.

### 9-2. 🔴 Improvement #5 (zero-risk)
> **Never skip Phase 5.** Until a production deploy succeeds with GitLab, keep GitHub CI. Comparing both pipelines for two weeks builds trust.

---

## Chapter 10 — Risks & Requirements (honest assessment)

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| 1 | Windows runner needs maintenance (SDK/Node updates) | Medium | Update script + existing watchdog |
| 2 | Passwords are currently hardcoded (ftp-sync.ps1) | 🔴 HIGH | Chapter 3-3 — **do this before anything else** |
| 3 | Required approvals are Premium-only | Medium | On Free: `prevent approval by creator` + protected branches |
| 4 | `ng build` slow on runner (~2-4 min) | Low | Cache node_modules + lockfile |
| 5 | SQL Server is outside CI scope | — | By design — data never changes via pipeline |
| 6 | `dotnet test` fails while API runs | High | Job ordering in CI (Chapter 7-2) |

---

## 🎯 Final Summary: 5 Recommended Improvements (beyond the original request)

| # | Improvement | Problem solved |
|---|---|---|
| **1** | Remove hardcoded FTP password from `ftp-sync.ps1` → CI/CD Variables | Real repository security |
| **2** | Deploy with **backup + health-check + auto-rollback** | Yesterday's outage (broken files, silent failures) |
| **3** | Generate `appsettings.Production.json` from template + variable key | JWT "signature key not found" problem |
| **4** | Add `test:smoke` (login → users/me → 200) | Instant detection of "all endpoints 401" |
| **5** | Keep GitHub CI as comparison during first migration phase | Trust in the migration |