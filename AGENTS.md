# AGENTS.md — Morabbi

مورابی = سامانهٔ تربیتی «نهضت تربیتی حضرت سیدالشهدا (ع)».

## پاسخ‌ها
- **همیشه به فارسی پاسخ بده.** قبل از هر ابزار/اقدام، یک خط `💭 فکر: ...` به فارسی بنویس.
- متن UI فارسی/RTL؛ شناسه‌های کد انگلیسی.

## ترتیب تغییرات بین دو سامانه
- هر قابلیت یا اصلاح ابتدا در **مورابی** (`D:\morabbi`) پیاده، تست و کامیت می‌شود.
- ⛔ **آینه‌سازی/هرگونه تغییر در نهضت‌پلاس (`D:\nehzat-plus\nehzat-plus`) مطلقاً از دستور خارج است.**
  - هیچ کد، commit، فایل، تنظیمات، یا دستکاری در آن repo انجام نشود — نه به‌صورت خودکار و نه به‌عنوان «ادامۀ همان کار».
  - تنها راه: **درخواست صریحِ کاربر برای همان کارِ مشخص.** در غیر این صورت اصلاً دست نزن.
  - (قید قدیمی «پس از تأیید صریح» حذف شد؛ این قاطعی‌تر از آن است.)
- ترتیب ثابت: مربی → (تأیید کاربر فقط برای push مورابی) — **نهضت‌پلاس = ممنوع مگر درخواستِ صریحِ کاربر**.

## استک رسمی (مهم)
| لایه | مسیر | پورت | توضیح |
|---|---|---|---|
| **بکند رسمی** | `backend/` | `:3010` | ASP.NET Core 10 (Clean Architecture) + EF Core + **SQL Server** (`Morabbi_Dev`). بکندی که `nehzat-plus` به آن وصل است. **قرآن (۶۲۳۶ آیه) + روایات (۱۷۱ رکورد) + جستجو فعال است.** |
| **فرانت رسمی** | `frontend/` | `:4210` | Angular 21 standalone. صفحات قرآن/روایات با جستجوی سرورساید. |

> ⚠️ فرانت‌اند **Angular** و بکند **SQL Server** است — هر تغییری باید بر همین استک باشد.
> نسل قدیمی `unified/` و ابزار SQLite (`tools/migrate-data`) **حذف شده‌اند** (تاریخچه در git).

## دستورات کلیدی
```bash
# بکند رسمی (solution: backend/Morabbi.slnx)
cd backend
dotnet run                          # API روی :3010 (DB: Morabbi_Dev)
dotnet run --seed                   # drop + recreate + seed
dotnet test tests/EducationalPlatform.Morabbi.Tests   # xUnit (بکند را اول STOP کن — قفل DLL)

# فرانت رسمی
cd frontend
npm install && npm start            # ng serve روی :4210
npm test                            # jest — 18 suite / 104 test (utils فقط؛ component-test نیست)
npx ng build                        # typecheck + تولید bundle (دستور build = ng build)
```

> ⚠️ **تست فرانت**: 18 spec file (10 utils + 8 component) — پوشش کامل نیست؛ برای راستی‌آزمایی UI از `npx ng build` (بدون خطا) + تست دستی در مرورگر استفاده کن.

## احراز هویت و نقش‌ها (نکتۀ مهم)
- **Login endpoint**: `POST /api/auth/local` (نه `/api/auth/login` — `login` مربوط به SSO/nehzat-plus است).
- **نقش‌های کاربر**: منبع اصلی جدول `morabbi.Morabbi_user_roles` است (multi-role). ستون‌های `SecondRole*` legacy هستند و فقط برای rollback نگه داشته شده‌اند.
- **سوییچ نقش**: `POST /api/auth/switch-role {role}` → توکن جدید با `scoped=1` و تک‌claim. بازگشت: `role: null`.
- **Scope**: `branch_manager` بی‌شعبه (بدون `BranchId`) → `AccessScope.NoBranch` → 403 + پیام راهنما (هرگز سراسری).
- **ماتریس دسترسی**: `GET /api/roles/matrix` → 36×12 (توانایی × نقش) + توانایی‌های کاربر جاری.
- **Audit log**: همهٔ رویدادهای حساس (`auth.switch_role`, `role.grant`, `role.revoke`, `role.request*`, `role.requested_change`) در `morabbi.Morabbi_audit_logs` ثبت می‌شوند.

## حساب‌های دمو (رمز همه `password123`)
| نقش | شماره |
|---|---|
| admin | `09120000001` |
| manager | `09120000002` |
| branch_manager | `09120000003` |
| evaluator | `09120000004` |
| coach | `09120000005` |

سلامت API: `GET http://localhost:3010/api/health` → `{status:"ok",service:"morabbi"}`

## راهنماها
- **یکپارچگی با nehzat-plus**: [docs/INTEGRATION_ARCHITECTURE.md](docs/INTEGRATION_ARCHITECTURE.md).
- **onboarding کامل (clone تا اجرا)**: [README.md](README.md).
- ⚠️ [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) **نسل قدیمی** است — فقط تاریخچه.

## هشدارها (landmines)
- **`dotnet test` وقتی بکند در حال اجراست FAIL می‌شود** (MSB3027/MSB3021 — DLL‌ها توسط process API lock هستند). برای تست، اول `dotnet run` / instance :3010 را ببند.
- **ساختار بکند**: `Morabbi.slnx` فقط ۴ پروژهٔ `src/*` را دارد؛ `tests/` **در solution نیست** — باید با مسیر صریح پروژه (`dotnet test tests/...`) اجرا شوند.
- **داده‌های SQL Server در git نیست** — بازسازی کامل فقط از backup دیتابیس یا `dotnet run --seed` (دادهٔ دمو) ممکن است. مسیر قبلی (import از SQLite با `tools/migrate-data`) **حذف شده است**.
- **جستجوی عمیق روایات** (`includeText=true`) روی ۲۳۱MB متن، ~۳۳-۶۰ ثانیه طول می‌کشد (LIKE full scan) — FTS روی این SQL Server نصب نیست.
- کلمهٔ `EF.Functions.Replace` در EF Core **وجود ندارد** (CS1929) — برای نرمال‌سازی عربی، داده را در حافظه فیلتر کن.
- بکند `Server=.` در `appsettings.Development.json` = instance پیش‌فرض SQL Server روی همان دستگاه؛ برای دستگاه دیگر تنظیم شود.
- لاگ‌های dev (`*.log/*.out/*.err`) gitignore شده‌اند.
- `nehzat-plus` رپوی جدا در `D:\nehzat-plus` است — سورس بکند مورابی **فقط** همین ریپو است.
- **پروداکشن: 403 روی PUT/PATCH/DELETE = ModSecurity (Plesk WAF)** نه کد اپ — توضیح و رفع در `docs/PROD_DEPLOY_WINDOWS_FTP.md` §۴-ب.
- **Pre-commit hook "Morabbi Guardian"**: secret-scan + backup snapshot. معمولا‌ چند ده‌ثانیه طول می‌کشد؛ اگر commit طولانی شد، این hook در حال اجراست (مشکل نیست).
- **Pre-push hook خودکار است**: watchdog را pause می‌کند (`logs/watchdog.paused`)، backend را stop، `dotnet test` + `npm build` را می‌گذراند و backend/frontend را دوباره بالا می‌آورد. پس push با watchdog فعال هم کار می‌کند — دستی هیچ‌چیز stop نکن.
- **watchdog قابل pause است**: ساختن فایل `logs/watchdog.paused` باعث می‌شود watchdog تا حذف فایل هیچ سرویسی را restart نکند (hook pre-push از همین استفاده می‌کند).
- **`ng serve` و `ng build` همزمان DEADLOCK می‌کنند** — هرگز `npx ng build` را در حالی که فرانت روی :4210 هست اجرا نکن (hook خودش فرانت را موقتا‌ stop می‌کند).
- اسکرپت‌های کمکی: `scripts/stop-backend.ps1` / `start-backend.ps1` / `stop-frontend.ps1` / `start-frontend.ps1` (stop = kill پورت ۳۰۱۰/۴۲۱۰؛ start = hidden window + log در `logs/`).

## Watchdog (اختیاری)
`scripts/watchdog.ps1` (یا `.bat`) هر ۱۵ ثانیه پورت‌های ۳۰۱۰/۴۲۱۰ را چک و اگر سرویسی DOWN باشد، آن را در پنجرهٔ مخفی دوباره بالا می‌آورد (log در `logs/watchdog.log`).
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\watchdog.ps1
```
