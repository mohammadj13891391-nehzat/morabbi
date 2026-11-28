# AGENTS.md — Morabbi

مورابی = سامانهٔ تربیتی «نهضت تربیتی حضرت سیدالشهدا (ع)».

## پاسخ‌ها
- **همیشه به فارسی پاسخ بده.** قبل از هر ابزار/اقدام، یک خط `💭 فکر: ...` به فارسی بنویس.
- متن UI فارسی/RTL؛ شناسه‌های کد انگلیسی.

## استک رسمی (مهم)
| لایه | مسیر | پورت | توضیح |
|---|---|---|---|
| **بکند رسمی** | `backend/` | `:3010` | ASP.NET Core 10 (Clean Architecture) + EF Core + **SQL Server** (`Morabbi_Dev`). بکندی که `nehzat-plus` به آن وصل است. **قرآن (۶۲۳۶ آیه) + روایات (۱۷۱ رکورد) + جستجو فعال است.** |
| **فرانت رسمی** | `frontend/` | `:4210` | Angular 21 standalone. صفحات قرآن/روایات با جستجوی سرورساید. |
| نسل یکپارچه (مرجع) | `unified/` | `:3015` | Next.js 16 + Prisma 6 + SQLite + PWA + قاب Android. **دیگر نسل فعال نیست** — مبدأ داده‌های اولیه و مرجع. |

> ⚠️ فرانت‌اند **Angular** و بکند **SQL Server** است — هر تغییری باید بر این استک باشد، نه unified.

## دستورات کلیدی
```bash
# بکند رسمی (solution: backend/Morabbi.slnx)
cd backend
dotnet run                          # API روی :3010 (DB: Morabbi_Dev)
dotnet run --seed                   # drop + recreate + seed
dotnet test tests/EducationalPlatform.Morabbi.Tests   # xUnit (بکند را اول STOP کن — قفل DLL)
cd tools/migrate-data && dotnet run # بازآفرینی قرآن/حدیث از unified SQLite (اختیاری)

# فرانت رسمی
cd frontend
npm install && npm start            # ng serve روی :4210
npx ng build                        # typecheck + تولید bundle (دستور build = ng build)
```

> ⚠️ **فرانت تست ندارد** — `package.json` فاقد اسکریپت `test` و وابستگی Vitest است و هیچ `*.spec.ts` در ریپو نیست. `npx ng test` را نداری و اجرا نکن؛ برای راستی‌آزمایی از `npx ng build` (بدون خطا) + تست دستی در مرورگر استفاده کن.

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
- **نسل یکپارچه**: [unified/README.md](unified/README.md) + `unified/server/AGENTS.md`.
- **onboarding کامل (clone تا اجرا)**: [README.md](README.md).
- ⚠️ [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) **نسل قدیمی** است — فقط تاریخچه.

## هشدارها (landmines)
- **`dotnet test` وقتی بکند در حال اجراست FAIL می‌شود** (MSB3027/MSB3021 — DLL‌ها توسط process API lock هستند). برای تست، اول `dotnet run` / instance :3010 را ببند.
- **ساختار بکند**: `Morabbi.slnx` فقط ۴ پروژهٔ `src/*` را دارد؛ `tests/` و `tools/migrate-data` **در solution نیستند** — باید با مسیر صریح پروژه (`dotnet test tests/...`) اجرا شوند.
- **داده‌های SQL Server در git نیست** — برای بازسازی کامل: `backend/tools/migrate-data` (منبع: `unified/server/prisma/dev.db`).
- `unified/server/prisma/dev.db` در git **نیست** — از `dev.db.part1..5.zip` (blob عادی، committed) بازسازی می‌شود. پس از تغییر بزرگ داده‌ای، **zip جدید را بساز، به ۵ تکه ۱۱ مگابایتی تقسیم کن و part‌ها را (هر کدام در commit جدا) commit کن**.
- **جستجوی عمیق روایات** (`includeText=true`) روی ۲۳۱MB متن، ~۳۳-۶۰ ثانیه طول می‌کشد (LIKE full scan) — FTS روی این SQL Server نصب نیست.
- کلمهٔ `EF.Functions.Replace` در EF Core **وجود ندارد** (CS1929) — برای نرمال‌سازی عربی، داده را در حافظه فیلتر کن.
- keystore اندروید (`unified/android/morabbi-release.keystore`) عمداً committed است (dev، ریپوی خصوصی) — حذفش نکن؛ رمزها در `unified/android/README.md`.
- بکند `Server=.` در `appsettings.Development.json` = instance پیش‌فرض SQL Server روی همان دستگاه؛ برای دستگاه دیگر تنظیم شود.
- لاگ‌های dev (`*.log/*.out/*.err`) gitignore شده‌اند.
- `nehzat-plus` رپوی جدا در `D:\nehzat-plus` است — سورس بکند مورابی **فقط** همین ریپو است.

## Watchdog (اختیاری)
`scripts/watchdog.ps1` (یا `.bat`) هر ۱۵ ثانیه پورت‌های ۳۰۱۰/۴۲۱۰ را چک و اگر سرویسی DOWN باشد، آن را در پنجرهٔ مخفی دوباره بالا می‌آورد (log در `logs/watchdog.log`).
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\watchdog.ps1
```
