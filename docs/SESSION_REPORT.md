# گزارش جلسه ۲۰۲۶-۱۱-۲۶ — وضعیت نهایی Morabbi

> این فایل گزارش وضعیت فعلی پروژه، قابلیت‌ها و نقاط بهبود برای جلسه‌های بعد است.

## ۱. معماری نهایی (استک رسمی)

| لایه | مسیر | تکنولوژی | پورت |
|------|------|-----------|-------|
| **بکند رسمی** | `backend/` | ASP.NET Core 10 + EF Core + **SQL Server** (`Morabbi_Dev`) | :3010 |
| **فرانت رسمی** | `frontend/` | **Angular 21** standalone | :4210 |

> ✅ مطابق تصمیم کارفرما: فرانت = Angular، بکند = SQL Server.
> ⛔ نسل قدیمی `unified/` (Next.js + SQLite + Android WebView) و ابزار `tools/migrate-data` در ۲۰۲۶-۱۱-۳۰ **حذف شدند** (تاریخچه در git).

## ۲. قابلیت‌های فعلی (همه تست‌شده)

### داده (SQL Server `Morabbi_Dev`)
- **قرآن کامل: ۶۲۳۶ آیه** (۱۱۴ سوره) — از Quranic Arabic Corpus
- **۹ کتاب حدیث: ۱۷۱ رکورد** (کافی، نهج‌البلاغه، نورالثقلین، علل‌الشرایع، سجادیه، غررالحکم، ثواب‌الاعمال، بحار/تحف‌العقول، بصائرالدرجات) — بدون آرتیفکت OCR
- اسکیمای جدید: `TextAr` (متن اصلی عربی) + `TextFa` (ترجمه/ساده‌شده، nullable) — migration `20261126173303_AddTextArTextFa`
- داده در git: ❌ حذف شد (`dev.db.part*.zip` + `backend/tools/migrate-data` در ۲۰۲۶-۱۱-۳۰ از repo رفتند) — بازسازی فقط از backup دیتابیس SQL Server

### جستجو (فعال)
- `GET /api/quran-verses/search?q=` — نرمال‌سازی عربی (حركات/همزه/الف‌وصل) + درون‌حافظه روی ۶۲۳۶ آیه — سریع
- `GET /api/hadiths/search?q=&includeText=` — مسیر سریع (Source/Narrator/Topic/TextFa) + **جستجوی عمیق** در متن (TextAr, ~33-60 ثانیه)
- `GET /api/quran-verses/{id}` و `GET /api/hadiths/{id}`
- paging با `skip`/`take` روی همه list endpoints
- تست‌ها: 20/20 search + 5/5 id-endpoints ✅

### فرانت Angular (:4210)
- صفحه‌های `quran-verses` و `hadiths`: جستجوی زنده debounce + checkbox «جستجوی عمیق در متن» + نمایش دو-زبانه + فرم‌های ویرایش با دو textarea
- CRUD کامل قرآن/حدیث برای admin/manager
- `api.service.ts`: ~۶۵ روش، توکن در localStorage، `hasRole()` case-insensitive

### احراز هویت
- بکند: LocalAuth HMAC (dev) + OIDC OAUTH2 (production) — توکن `at+jwt`
- حساب‌های demo: `09120000001` admin / `09120000002` manager / `09120000003` branch_manager / `09120000004` evaluator / `09120000005` coach — همه `password123`
- CORS: :4210/:4201/:3010 ✅

## ۳. وضعیت push (تکمیل ✅)
- remote = local = `766fc40` — **همه روی GitHub**
- remote SSH: `git@github.com:mohammadj13891391-nehzat/morabbi.git` (HTTPS خراب بود — توکن GCM خالی؛ SSH با کلید `id_ed25519_nehzat` کار می‌کند)
- دیتابیس به‌صورت ۵ blob عادی ۱۱ مگابایتی push شد (LFS از S3 قطع می‌خورد؛ blob عادی ۱۱MB در این شبکه ~۴-۵ دقیقه)

## ۴. نقاط بهبود — وضعیت

| # | مورد | وضعیت | توضیح |
|---|------|--------|-------|
| 1 | **🟠 کیفیت داده حدیث** | ✅ تحلیل + chunking | `docs/HADITH_SPLIT_STRATEGY.md` + ابزار `backend/tools/chunk-hadith` — ۱۴۸ رکورد بلند به ۸۸٬۸۹۰ chunk شکسته شد |
| 2 | **🟠 سرعت جستجوی عمیق** | ✅ بهینه شد | Chunking + in-memory parallel scan — از ۳۳-۶۰s به ۲.۴-۳.۷s |
| 3 | **🟠 حذف نسل قدیمی** | ✅ حذف | `unified/` و `tools/migrate-data` حذف شدند (۲۰۲۶-۱۱-۳۰) |
| 4 | **🟠 CI/CD** | ✅ تکمیل | `.github/workflows/ci.yml` — build+test backend + build+jest frontend |
| 5 | **🟡 تست خودکار** | ✅ تکمیل | 29 xUnit (backend) + 27 Jest (frontend: 5 کامپوننت) |
| 6 | **🟡 Lint** | ⏸️ | خارج از scope |
| 7 | **🟡 امنیت** | ✅ تکمیل | `.env.example` + docs env var strategy + Pkcs pin |
| 8 | **🟡 حافظه git** | ✅ تکمیل | `git lfs prune` — 278MB → 0MB |
| 9 | **🟡 deploy** | ✅ تکمیل | راهنمای IIS + SQL Server در README |
| 10 | **🟢 docs فرسوده** | ✅ تکمیل | `docs/DEVELOPMENT_LOG.md` با header legacy علامت‌گذاری شد |

## ۵. دستورات کلیدی

```bash
# بکند رسمی
cd D:\morabbi\backend
dotnet run                      # :3010
dotnet run --seed               # drop + recreate + seed

# فرانت رسمی
cd D:\morabbi\frontend
npm start                       # :4210
npx ng build                    # typecheck + bundle (تست خودکار ندارد)
```

## ۶. تله‌ها و نکات
- **FTS نصب نیست** روی SQL Server این ماشین
- `EF.Functions.Replace` در EF Core وجود ندارد (CS1929) — نرمال‌سازی را در حافظه C# بکن
- `Server=.` در appsettings = instance پیش‌فرض SQL Server (مکان‌وابسته)
- kill بکند قبل از `dotnet build` (قفل DLL)
- شبکه: GitHub S3 (LFS) ≈10-24KB/s و قطع‌خور؛ blob عادی ≤۱۱MB موفق
- PowerShell: `Process::Start` با pipe stdout در ابزار timeout می‌خورد
