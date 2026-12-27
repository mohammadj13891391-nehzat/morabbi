# مورابی (Morabbi)

سامانهٔ تربیتی «نهضت تربیتی حضرت سیدالشهدا (ع)».

> **استک رسمی**: بکند **ASP.NET Core + SQL Server** (`backend/`) + فرانت‌اند **Angular** (`frontend/`).
> دادهٔ کامل **قرآن (۶۲۳۶ آیه)** و **۹ کتاب حدیث (۱۷۱ روایت)** در دیتابیس SQL Server بارگذاری شده و **جستجو در قرآن و روایات فعال** است.

| لایه | مسیر | فناوری | پورت dev | وضعیت |
|---|---|---|---|---|
| **بکند رسمی** | `backend/` | ASP.NET Core (Clean Architecture) + EF Core + **SQL Server** | `:3010` | **فعال — استک اصلی** (قرآن + حدیث + جستجو) |
| **فرانت رسمی** | `frontend/` | Angular 21 standalone + Vitest | `:4210` | **فعال — SPA اصلی** |

> نسل قدیمی `unified/` (Next.js + SQLite) و ابزار import آن حذف شده‌اند؛ تاریخچه در git.
> معماری یکپارچگی با `nehzat-plus`: [docs/INTEGRATION_ARCHITECTURE.md](docs/INTEGRATION_ARCHITECTURE.md)

---

## 🚀 onboarding همکار (clone تا اجرا با دادهٔ کامل)

ریپو **public** است. همکار فقط این مراحل را انجام دهد:

```bash
# ۱. clone
git clone https://github.com/mohammadj13891391-nehzat/morabbi.git
cd morabbi

# ۲. بکند را اجرا کن (DB: Morabbi_Dev خودکار ساخته/مهاجرت/seed می‌شود)
cd backend
dotnet run                # API روی :3010

# ۳. (ترمینال جدا) فرانت‌اند
cd frontend
npm install
npm start                 # روی :4210
```

ورود: <http://localhost:4210> — حساب admin: `09120000001`/`password123`
سلامت API: `GET http://localhost:3010/api/health`

### شروع سریع

#### بکند (:3010)

```bash
cd backend
dotnet run            # API روی :3010 — DB: Morabbi_Dev
```

**پیش‌نیاز**: .NET SDK 10 + **SQL Server** (Windows Auth, instance پیش‌فرض).
- دیتابیس `Morabbi_Dev` هنگام استارت به‌صورت خودکار ساخته/مهاجرت می‌شود.
- برای بازآفرینی کامل + seed: `dotnet run --seed`
- ⚠️ **بازسازی دادهٔ قرآن/روایات (۶۲۳۶ آیه + ۱۷۱ روایت) از git ممکن نیست** — داده‌ها در git نیستند. منبع قبلی (SQLite) حذف شده؛ فقط از backup دیتابیس SQL Server استفاده کنید.

> ⚠️ مقدار `Server=.` در `backend/src/EducationalPlatform.Morabbi.API/appsettings.Development.json` یعنی «instance پیش‌فرض SQL Server روی همان دستگاه». اگر instance شما فرق دارد، `ConnectionStrings:DefaultConnection` را تنظیم کنید. بقیهٔ مقادیر آن فایل (LocalAuth secret، VAPID keys) صرفاً dev هستند.

### ۲. فرانت‌اند (:4210)

```bash
cd frontend
npm install
npm start             # روی :4210
```

**پیش‌نیاز**: Node.js (تست با Node 26).

- SPA: <http://localhost:4210>
- صفحات **قرآن** و **روایات** دارای **جستجوی سرورساید** هستند (روایات: دکمهٔ «جستجوی عمیق» برای جستجو در متن کامل).

### حساب‌های دمو (بکند)
`09120000001`/`password123` (admin)، `09120000002`/`password123` (manager)، `09120000003`/`password123` (branch_manager)، `09120000004`/`password123` (evaluator)، `09120000005`/`password123` (coach).

### سلامت API
`GET http://localhost:3010/api/health` → `{status:"ok",service:"morabbi"}`

---

## داده‌ها: قرآن و روایات

- **قرآن**: ۶۲۳۶ آیه، ۱۱۴ سوره (متن عثمانی + ساده‌شده). جدول `Morabbi_quran_verses` با فیلدهای `TextAr` (عثمانی) + `TextFa` (ساده‌شده).
- **روایات**: ۱۷۱ روایت از ۹ کتاب (کافی، نهج‌البلاغه، نورالثقلین، علل‌الشرایع، سجادیه، غررالحکم، ثواب‌الاعمال، تحف‌العقول، بصائرالدرجات). جدول `Morabbi_hadiths` با `TextAr` + `TextFa`.
- **جستجو**:
  - `GET /api/quran-verses/search?q=` — نرمال‌سازی عربی (تشدید/همزه) + جستجو در متن عربی/ساده‌شده/سوره/موضوع
  - `GET /api/hadiths/search?q=&includeText=` — سریع (متادیتا) یا `includeText=true` برای متن کامل

### متغیرهای محیطی (تولید)

رازها و پیکربندی‌های حساس در **تولید** از طریق متغیرهای محیطی تزریق می‌شوند (نه از فایل‌های JSON).
ASP.NET Core به‌صورت خودکار env var را با اولویت بالاتر از `appsettings.json` می‌خواند.

```bash
# مثال: تنظیمات تولید
export ConnectionStrings__DefaultConnection="Server=PROD;Database=Morabbi;..."
export LocalAuth__Secret="YOUR_PRODUCTION_HMAC_KEY"
export Push__Vapid__PublicKey="YOUR_VAPID_PUBLIC_KEY"
export Push__Vapid__PrivateKey="YOUR_VAPID_PRIVATE_KEY"
export Ai__ApiKey="YOUR_ZAI_API_KEY"
```

فایل مرجع: [`backend/src/EducationalPlatform.Morabbi.API/.env.example`](backend/src/EducationalPlatform.Morabbi.API/.env.example)

> ⚠️ مقادیر `appsettings.Development.json` فقط برای dev هستند. در تولید، `appsettings.json` مقادیر خالی دارد و env var منبع اصلی است.
---

## 🖥️ استقرار production (IIS + SQL Server)

### ملزومات

**روی سرور (Windows Server 2019/2022):**
| مورد | توضیح |
|---|---|
| نقش IIS | Web Server (IIS) از Server Manager |
| **ASP.NET Core 10 Hosting Bundle** | ⭐ الزامی — شامل ANCM (ASP.NET Core Module v2). [دانلود](https://dotnet.microsoft.com/download/dotnet/10.0) → «Hosting Bundle». بدون آن خطای `500.19` می‌گیرید |
| SQL Server 2019+ | دسترسی از طریق Windows Auth (هویت Application Pool) یا SQL Auth |
| گواهی SSL | Let's Encrypt یا self-signed (برای تست) |

**فقط روی ماشین build (نه سرور):** .NET SDK 10 + Node.js 20+

### ۱. بیلد (روی ماشین توسعه)

```bash
# بکند → خروجی شامل web.config (میزبانی in-process)
cd backend
dotnet publish src/EducationalPlatform.Morabbi.API -c Release -o publish

# فرانت → build پیش‌فرض production است (fileReplacements فعال)
cd frontend
npm install
npx ng build
# خروجی static: frontend/dist/morabbi-frontend/browser/
```

### ۲. ساختار فایل‌ها روی سرور

```
C:\inetpub\wwwroot\morabbi\          ← ریشهٔ سایت IIS = static فرانت
├── index.html
├── main-*.js / styles-*.css ...
└── api\                             ← Application «/api» = خروجی publish بکند
      ├── web.config                 ← تولیدشده توسط dotnet publish (hostingModel="inprocess")
      ├── EducationalPlatform.Morabbi.API.dll
      └── appsettings*.json
```

> ✅ روتینگ Angular **hash** است (`withHashLocation`) → نیازی به URL Rewrite یا قانون SPA fallback نیست. درخواست‌های `/api/*` به Application جدا می‌روند و بقیه static سرو می‌شوند.

### ۳. تنظیمات IIS

1. **سایت جدید** (`Morabbi`) → Physical Path = فولدر static فرانت → Binding: `https` (443) + `http` (80)
2. روی سایت → **Add Application** → نام `api` → Physical Path = فولدر `publish` (باید `web.config` همان‌جا باشد)
3. **Application Pool** (همان سایت):
   - .NET CLR Version = **`No Managed Code`** ⭐ (الزامی برای میزبانی in-process)
   - Managed Pipeline Mode = `Integrated`
   - Identity = `ApplicationPoolIdentity` یا حساب دامنه‌ای که به SQL دسترسی دارد
4. ⚠️ چون `UseHttpsRedirection` در production فعال است، **binding حتماً https باشد** وگرنه redirect به پورت اشتباه می‌رود.
5. (اختیاری، برای دیباگ) در `web.config` داخل تگ `<aspNetCore ...>`: `stdoutLogEnabled="true"` و `stdoutLogFile=".\logs\stdout"`

### ۴. تنظیمات کجا قرار گیرند؟

اولویت خواندن در ASP.NET Core:
```
appsettings.json → appsettings.{Environment}.json → Environment Variables → command line
```

**رازها (secret) هرگز در فایل نروند → روی سرور در Environment Variable** (سطح Application Pool از IIS → Advanced Settings → Environment Variables، یا متغیر سطح Machine):

| متغیر محیطی | مقدار/توضیح |
|---|---|
| `ConnectionStrings__DefaultConnection` | `Server=SQLSERVER;Database=Morabbi_Prod;Trusted_Connection=True;TrustServerCertificate=True` |
| `LocalAuth__Secret` | رشتهٔ تصادفی ≥۳۲ کاراکتر (`openssl rand -hex 32`) — ⭐ **الزامی؛ بدون آن سرویس بالا نمی‌آید** |
| `LocalAuth__Issuer` و `LocalAuth__Audience` | `https://your-domain` (URL عمومی سایت) |
| `Oidc__Authority` و `Oidc__ValidAudience` | فقط برای ورود یکپارچه با `nehzat-plus` (مقادیر پیش‌فرض در `appsettings.json` هست) |
| `Push__Vapid__PublicKey` / `Push__Vapid__PrivateKey` | کلیدهای VAPID برای پوش‌نوتیفیکیشن (اختیاری) |
| `Ai__ApiKey` | کلید سرویس AI (اختیاری) |
| `Cors__AllowedOrigins__0` | فقط اگر فرانت و API روی دامنهٔ متفاوت باشند (same-origin لازم نیست) |
| `ASPNETCORE_ENVIRONMENT` | `Production` (پیش‌فرض IIS همین است) |

> ⚠️ **دو نکتهٔ حیاتی:**
> 1. نام متغیر را با **دو آندراسکور** بنویسید (`LocalAuth__Secret`) — چون در `appsettings.json` مقدار `LocalAuth:Secret` خالی (`""`) است، متغیر `MORABBI_LOCAL_AUTH_SECRET` خوانده **نمی‌شود** و سرویس با خطا بالا می‌آید.
> 2. `appsettings.Development.json` را روی سرور **deploy نکنید** (حاوی راز dev است؛ در production لود هم نمی‌شود ولی روی دیسک می‌ماند).

### ۵. دیتابیس SQL Server

- **اولین استارت**: اگر دیتابیس نباشد، خودکار ساخته و migration اعمال می‌شود (بدون دستور اضافه).
- **دادهٔ قرآن/روایات فقط از backup** بازسازی می‌شود (مسیر import از SQLite حذف شده):
  ```sql
  RESTORE DATABASE Morabbi_Prod FROM DISK = 'D:\backup\Morabbi.bak';
  ```
- اگر `Trusted_Connection=True` دارید: login ویندوزِ هویت pool (مثلاً `IIS APPPOOL\Morabbi`) را در SQL Server بسازید و به DB دسترسی `db_owner` بدهید؛ یا از SQL Auth با کاربر محدود استفاده کنید.
- ⛔ **هرگز `dotnet run --seed` روی production** — این دستور کل دیتابیس را حذف و از نو می‌سازد!
- سیدر دمو فقط روی DB **خالی** اجرا می‌شود (idempotent)؛ بعد از اولین استارت، رمز `password123` حساب‌ها را عوض کنید.

### ۶. راستی‌آزمایی

```
GET https://your-domain/api/health   → {"status":"ok","service":"morabbi"}   (بدون توکن)
GET https://your-domain/             → صفحهٔ ورود Angular
```

| علامت | علت |
|---|---|
| `500.19` | Hosting Bundle نصب نیست یا `web.config` جای درست نیست |
| `502.5` | مسیر dll اشتباه یا رانتایم .NET نصب نیست |
| `401` روی همهٔ API | `LocalAuth__Secret` تنظیم نشده یا Issuer/Audience با توکن نمی‌خواند |
| حلقهٔ redirect / خطای پورت | binding https ندارید |
| خطای استارت app | لاگ: Event Viewer → Application → منبع **ASP.NET Core Module** |
| `550 … used by another process` هنگام آپلود dll | فایل در حافظۀ worker است؛ با FTP `RNFR/RNTO` تغییرنام دهید سپس آپلود کنید (بکاپ: `docs/PROD_DEPLOY_WINDOWS_FTP.md` §۳) |
| `TypeLoadException: … does not have an implementation` | باینری مخلوط روی سرور (یک dll جا افتاده) — همهٔ `EducationalPlatform.Morabbi.*.dll` را هم‌نسخه کنید |

### چک‌لیست امنیتی production

- [ ] HTTPS تنظیم و redirect فعال
- [ ] رمز همهٔ حساب‌های دمو عوض شده
- [ ] رازها فقط در Environment Variable (نه در فایل‌های روی دیسک)
- [ ] `appsettings.Development.json` روی سرور نیست
- [ ] دستور `--seed` هرگز در production اجرا نشده
- [ ] SQL Server از بیرون شبکه در دسترس نیست (فقط سرور وب)
- [ ] `dotnet publish` مجدد = جایگزینی فولدر `api` + Recycle Application Pool

---

## نکات برای همکار

- **`docs/DEVELOPMENT_LOG.md` مربوط به نسل قدیمی (Next.js نسل اول) است** — به‌عنوان تاریخچه بخوانید، نه راهنمای فعلی.
- داده‌های SQL Server (`Morabbi_Dev`) در git نیستند؛ برای بازسازی کامل از **backup دیتابیس** استفاده کنید (مسیر import از SQLite حذف شده است).
- لاگ‌های dev (`*.log`، `*.out`، `*.err`) gitignore شده‌اند و نباید commit شوند.

## ساختار مستندات

| فایل | محتوا |
|---|---|
| [docs/INTEGRATION_ARCHITECTURE.md](docs/INTEGRATION_ARCHITECTURE.md) | یکپارچگی با nehzat-plus |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | راهنمای استقرار |
| [docs/PROD_DEPLOY_WINDOWS_FTP.md](docs/PROD_DEPLOY_WINDOWS_FTP.md) | دیپلوی واقعی روی هاست Plesk/Windows با FTP (ترفند قفل DLL، envهای SSO، چک‌لیست) |
| [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) | ⚠️ نسل قدیمی — فقط تاریخچه |
