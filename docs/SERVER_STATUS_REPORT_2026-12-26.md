# گزارش وضعیت سرور پروداکشن — مورابی
**تاریخ:** ۲۶ دسامبر ۲۰۲۶، ۱۵:۰۹ UTC  
**وضعیت کلی:** 🔴 **API پروداکشن کاملاً قطع است**

---

## 📊 خلاصه وضعیت

| سرویس | وضعیت | جزئیات |
|---|---|---|
| **API پروداکشن** | 🔴 **401 در همه‌جا** | `/api/health`، `/api/auth/local`، `/` — همه 401 از Kestrel |
| **فرانت پروداکشن** | ✅ 200 | `app.nehzat128.ir/morabi/` بالا است، ولی بدون API کار نمی‌کند |
| **API لوکال (dev)** | ✅ 200 | `:3010/api/health` و لاگین admin هر دو کار می‌کنند |
| **فرانت لوکال (dev)** | ✅ 200 | `:4210` بالا است |

---

## 🔍 تشخیص مشکل

### ۱. مشکل از web.config نیست
- ✅ فایل `httpdocs/api/web.config` موجود است (1589 bytes)
- ✅ محتوا سالم است و شامل تنظیمات ASP.NET Core + environment variables
- ⚠️ در ابتدا Size: 0 bytes بود، دوباره آپلود شد

### ۲. مشکل اصلی: **DLLهای سرور خراب/ناقص هستند**

مقایسه فایل‌های DLL بین build محلی و سرور:

| فایل | محلی (12/16/2026) | سرور (12/26/2026) | اختلاف |
|---|---|---|---|
| `EducationalPlatform.Morabbi.API.dll` | 271,872 bytes | **138,240 bytes** | ❌ **۱۳۳KB کوچک‌تر** |
| `EducationalPlatform.Morabbi.Infrastructure.dll` | 3,395,584 bytes | **557,056 bytes** | ❌ **۲.۸MB کوچک‌تر** |

**نتیجه:** DLLهای سرور با کد فعلی ما (commit `aab2eb3`) مطابقت ندارند. احتمالاً:
- یک build ناقص/ناموفق انجام شده
- فایل‌ها به‌صورت دستی آپلود شده‌اند (بدون publish کامل)
- یا فرآیند دیپلوی midway متوقف شده

### ۳. علائم مشکل

API پاسخ‌های زیر را برمی‌گرداند:
```
HTTP/1.1 401 Unauthorized
Server: Kestrel
WWW-Authenticate: Bearer
X-Powered-By: ASP.NET
```

این یعنی:
- اپلیکیشن ASP.NET Core **بالاست** (پروسس Kestrel اجرا می‌شود)
- ولی **authentication middleware** همه‌چیز را قبل از رسیدن به endpointها بلوکه می‌کند
- در حالی که کد `Program.cs` **FallbackPolicy ندارد** و health endpoint باید عمومی باشد

**علت:** DLLهای خراب باعث می‌شوند middleware به‌درستی configure نشود یا startup crash کند.

---

## 📁 وضعیت فایل‌ها روی سرور

### فایل‌های کلیدی در `httpdocs/api/`:

```
12-22-26  09:20AM                 1833 appsettings.Development.json
12-22-26  09:20AM                 1569 appsettings.json
12-22-26  09:48AM                  401 appsettings.Production.json
12-25-26  11:20PM                32629 EducationalPlatform.Morabbi.API.deps.json
12-26-26  04:57PM               138240 EducationalPlatform.Morabbi.API.dll    ← ❌ خراب
12-25-26  11:20PM               152064 EducationalPlatform.Morabbi.API.exe
12-24-26  04:18AM                84616 EducationalPlatform.Morabbi.API.pdb
12-25-26  11:20PM                  537 EducationalPlatform.Morabbi.API.runtimeconfig.json
12-26-26  04:53PM               557056 EducationalPlatform.Morabbi.Infrastructure.dll  ← ❌ خراب
12-26-26  04:58PM                 3865 web.config
```

**نکته:** تاریخ‌های 12-26-26 نشان می‌دهند که **چند ساعت پیش** فایل‌هایی آپلود شده‌اند (احتمالاً توسط فرد دیگر یا اسکریپت خودکار).

---

## ✅ آنچه کار می‌کند

- **کد و بیلد محلی**: commit `aab2eb3` سالم است و در لوکال تست پاس شده
- **فرانت**: آپلود شده، پیل نقش تست شد (تا وقتی API قطع شده)
- **حساب دمو**: `09120000099` ساخته شد (id=48، دو نقش)، ولی الان به‌خاطر قطعی API کار نمی‌کند
- **web.config**: دوباره آپلود و بررسی شد — سالم است

---

## 🛠 اقدام لازم

### راه‌حل فوری

باید **DLLهای صحیح را دوباره دیپلوی کنم** — از build فعلی محلی:

1. **Build تازۀ بکند:**
   ```powershell
   cd D:\morabbi\backend
   dotnet publish -c Release -o publish
   ```

2. **آپلود DLLهای صحیح به سرور:**
   - `EducationalPlatform.Morabbi.API.dll` (271,872 bytes)
   - `EducationalPlatform.Morabbi.Infrastructure.dll` (3,395,584 bytes)
   - `EducationalPlatform.Morabbi.Application.dll` (251,904 bytes)
   - `EducationalPlatform.Morabbi.Domain.dll` (56,832 bytes)
   - و سایر dependencyها

3. **Restart app pool از Plesk:**
   - بروید به `Websites & Domains` → `api.nehzat128.ir`
   - App pool را **Restart** کنید

### یا (اگر دسترسی Plesk ندارید)

از پشتیبانی هاست بخواهید:
1. App pool مربوط به `api.nehzat128.ir` را restart کند
2. یا تأیید کند که DLLهای صحیح در `httpdocs/api/` قرار دارند

---

## 📝 تاریخچه وقایع

| زمان | رویداد |
|---|---|
| ۲۴ دسامبر، ~۱۲:۰۰ | دیپلوی موفق فرانت (commit `aab2eb3`) + پیل نقش تست شد |
| ۲۴ دسامبر، ~۱۳:۳۵ | متوجه شدیم web.config مفقود است → restore شد |
| ۲۵ دسامبر، ~۲۳:۲۰ | DLLهای جدیدی روی سرور ظاهر می‌شوند (احتمالاً دیپلوی ناقص) |
| ۲۶ دسامبر، ~۱۶:۵۷ | API کاملاً قطع می‌شود (همه‌جا 401) |
| ۲۶ دسامبر، ~۱۵:۰۹ | تشخیص: DLLهای سرور خراب هستند |

---

## 🔗 منابع

- **کد مخزن:** `D:\morabbi` (commit `aab2eb3`)
- **API پروداکشن:** `https://api.nehzat128.ir/morabi`
- **فرانت پروداکشن:** `https://app.nehzat128.ir/morabi/`
- **بکاپ web.config:** `C:\Users\Ya Mahdi\AppData\Local\Temp\opencode\prod-api-backup-20261223\web.config`

---

**تهیه‌کننده:** دستیار هوش مصنوعی (OpenCode)  
**وضعیت:** نیازمند مداخله فوری برای دیپلوی مجدد DLLهای صحیح