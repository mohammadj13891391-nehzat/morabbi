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
| [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) | ⚠️ نسل قدیمی — فقط تاریخچه |
