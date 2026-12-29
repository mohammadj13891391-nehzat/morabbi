# دیپلوی پروداکشن مورابی روی هاست Plesk/Windows (فقط FTP)

راهنمای عملیِ همان مسیری که نسخهٔ **v3.1.0** با آن دیپلوی شد (v3.0.2 هم همین‌طور).
همهٔ دستور‌ها از روی ماشین توسعه و با **FTP** اجرا می‌شوند؛ دسترسی RDP/IIS نداریم.

## ۱) نقشهٔ هاست

> ⚠️ **تصحیح ۱۴۰۴-۱۰-۰۲ (تجربهٔ تلخ):** فایلو‌اپت‌های واقعی روی **`45.159.112.150` = `wh035.irandns.com`** هستند
> (همان که DNS `api/app/nehzat128.ir` به آن اشاره می‌کند). IP قدیمی `193.141.65.146` (wh031) هنوز FTP با همان
> نام‌کاربری/رمز دارد و **سکوت می‌کند** — آپلود آنجا هیچ اثری روی سرویس زنده ندارد. همیشه با `45` کار کنید.
> پنل Plesk: `https://wh035.irandns.com:8443` (همان user/pass FTP). گواهی SSL روی wh035 معتبر است (on 193 منقضی بود).

| سرویس | دامنه | پوشۀ فیزیکی (FTP) |
|---|---|---|
| بکند مورابی | `https://api.nehzat128.ir/morabi` | `httpdocs/api` ← **ریشهٔ وب‌اپ، بدون زیرپوشه** (پیشوند `/morabi` فقط نام application در IIS است) |
| otuh2 (SSO provider) | `https://api.nehzat128.ir/oauth` | `httpdocs/api/oauth` |
| فرانت مورابی | `https://app.nehzat128.ir/morabi/` | `httpdocs/app/morabi` |

- هر اپ با `web.config` خودش و `hostingModel="outofprocess"` + `processPath="dotnet"` اجرا می‌شود.
- ⚠️ فایل‌های حذف‌شدهٔ فرانت (chunk های قدیمی) سمت سرور پاک نمی‌شوند؛ `ftp-sync.ps1` فقط آپدیت/اضافه می‌کند.
- ⚠️ **هرگز `App_Data` را لمس/حذف نکنید.** اسکرین‌شات‌های بازخورد کاربران در
  `httpdocs/api/App_Data/feedback-uploads` ذخیره می‌شوند و دادهٔ کاربرند (۲۰۲۶-۱۲-۲۸ با خالی‌شدنِ `App_Data` از بین رفتند).
  از نسخهٔ بعدی کلید پیکربندی `FeedbackUploads:Dir` در `appsettings.Production.json` مسیر را به یک مسیر ثابتِ خارج از
  پوشهٔ deploy (مثلاً `C:\Program Files\FeedbackUploads` یا `../App_Data`) اشاره می‌دهد تا deployهای جایگزینی داده را نسوزانند.

## ۲) ساخت و همگام‌سازی

```powershell
# بکند
cd D:\morabbi\backend
# ⚠️ حتماً با RID: publish بدون -r win-x64 فایل facade (۲۷۶KB SqlClient) و
# deps با runtimeTargets می‌سازد → روی سرور FileNotFoundException (System.Runtime v9)
# و 502 می‌دهد. دیپلوی‌های موفق همگی win-x64 بودند (root SqlClient ≈ ۱.۶MB).
# ⚠️ ALSO: پوشهٔ خروجی publish باید تَر (fresh) باشد — فایل‌های باقی‌مانده از
# publishهای قدیمی (مثلاً System.Configuration.ConfigurationManager 9.0.4 بیلد net9)
# در ریشه می‌مانند و چون deps نسخهٔ 6.0.1 را می‌طلبد، دیف-سنک (مقایسۀ اندازه)
# آن‌ها را رد می‌کند → همان 502 با System.Runtime v9. اول Remove-Item پوشهٔ خروجی.
dotnet publish src/EducationalPlatform.Morabbi.API -c Release -r win-x64 --self-contained false -o D:\morabbi\publish\api --nologo
# فرانت (نخست frontend را stop کن و logs\watchdog.paused بساز تا build با ng serve deadlock نکند)
cd D:\morabbi\frontend
npx ng build

# بکاپ کامل بکند فعلی سرور (rollback) — قبل از جایگزینی DLL
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ftp-backup-api.ps1
# خروجی: C:\Users\Ya Mahdi\AppData\Local\Temp\opencode\prod-api-backup-<date>
# (لاگ‌ها را بکاپ نمی‌گیرد؛ همهٔ DLL + web.config + appsettings را دارد)

# بکند: دیپلوی با rename-then-upload (§۳) + راستی‌آزمایی اندازه + لمس web.config
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\deploy-api-rename-upload.ps1 `
  -WebConfig "$env:TEMP\opencode\prod-web.config.current" -Suffix "bak$(Get-Date -Format MMdd)"
# خروجی: ۱۲ rename + ۱۲ upload + verify + touch web.config؛ فایل‌های بکاپ باقی می‌مانند
# ⚠️ اگر پکیج‌های NuGet بین دو دیپلوی تغییر کرده‌اند، ۱۲ فایل کافی نیست:
# بقیۀ publish (DLLهای runtimes/ و satellites) را با دیف-سنک پایثونی همگام کنید
# (مثال: ftp-diff-sync.py — هرگز web.config/appsettings.Production را بازنویسی نکند).

# health + canary (فیلد جدید در پاسخ /api/users) را چک کن، بعد .old1ها را حذف کن:
python scripts\ftp-rename.py --del "EducationalPlatform.Morabbi.API.dll.old1"
# (یا هر ۱۲ مورد — فهرست دقیق در deploy-api-rename-upload.ps1)

# فرانت: همگام‌سازی افزایشی (appsettings* و web.config هرگز آپلود نمی‌شوند)
cd D:\morabbi
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ftp-sync.ps1 -LocalDir frontend\dist\morabbi-frontend\browser -RemoteDir httpdocs/app/morabi

# حتماً بلافاصله بعد از sync: prune.chunkهای کهنه (§۲-ب) — بی‌خطر است، دلیل در همان بخش
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ftp-prune.ps1 -LocalDir frontend\dist\morabbi-frontend\browser -RemoteDir httpdocs/app/morabi -Delete
```

اعتبار نام‌ها روی سرور: `EducationalPlatform.Morabbi.API.dll` باید همان `arguments` در `web.config` باشد.

### ۲-ب) پاک‌سازی باندل‌های کهنه (فقط فرانت)
`ftp-sync` فقط آپلود می‌کند؛ chunkهای نسخه‌های قبلی روی سرور می‌مانند. برای حذف آن‌ها:

```powershell
# DryRun (پیش‌فرض): فهرست «ناموجود در بیلد فعلی» را نشان می‌دهد
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ftp-prune.ps1 -LocalDir frontend\dist\morabbi-frontend\browser -RemoteDir httpdocs/app/morabi
# حذف واقعی
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ftp-prune.ps1 -LocalDir frontend\dist\morabbi-frontend\browser -RemoteDir httpdocs/app/morabi -Delete
```
- فقط فایل‌هایی حذف می‌شوند که ۱) در بیلد فعلی نیستند و ۲) نامشان الگوی بیلد است (`main-*.js`, `chunk-*.js`, `styles-*.css`, `polyfills-*.js`, `.map`, `ngsw*`, `index.html`, `sw.js`, …)؛ هر فایل دیگر (مثلاً `web.config`، `*.log`، هرچیزی که ما نساخته‌ایم) **دست نمی‌خورد** و در بخش «NOT build output» لیست می‌شود.
- **سیاست جاری: prune را بلافاصله بعد از هر `ftp-sync` اجرا کن** (نه «بعد از فعال‌شدن SW»). دلیل بی‌خطر بودن با طراحی فعلی SW (`public/sw.js`):
  - `index.html`/ناوبری **network-first** است → هر ریلود آنلاین همان لحظه `index` تازه (و `main` تازه‌ای که sync آپلود کرده) را می‌گیرد؛ چون sync قبل از prune تمام باندل تازه را گذاشته، هیچ `index` فعالی به فایل حذف‌شده اشاره نمی‌کند.
  - `main/chunk/styles` (هش‌دار) **cache-first** است → کاربری که باندل قدیمی را بار کرده، کپی کامل آن را در کشِ خود (`morabbi-v4`) دارد و سرو می‌شود؛ حذف کپی سرور او را نمی‌شکند.
  - تنها ریسک نظری (کش shellِ قدیمی + evict از کش + آنلاین) عملاً رخ نمی‌دهد چون shell network-first است.
- (تجربۀ ۲۰۲۶-۱۲-۲۳: ۸۳ فایل / ۱.۶۴MB کهنه بلافاصله بعد از sync حذف شد؛ باندل فعال روی سرور ۲۰۰ و chunkهای قدیمی ۴۰۰ شد؛ کاربرِ در حال استفاده در کشِ SW خودش سالم ماند.)

## ۳) ⚠️ landmine: قفل DLL روی IIS (`550 ... used by another process`)

هنگام آپلود باینریِ جایگزین، ANCM/worker قدیمی فایل را در حافظه دارد:

```
< 550 The process cannot access the file because it is being used by another process.
```

ترفندهای بی‌فایده (تجربه شد): `app_offline.htm` (سایت 503 می‌شود ولی قفل می‌ماند)، لمس/ویرایش `web.config`،
`<processModel idleTimeout>`، و حتی `DELE`.

✅ **راه‌حل قطعی = تغییرنام_then_آپلود** (در ویندوز، rename فایل in-use مجاز است):

⚠️ **curl این rename را نمی‌توان اعتماد کرد** (تجربۀ ۲۱ دی ۱۴۰۵): `-Q "-RNFR ..."` روی این سرور
خودش اجرا می‌شود اما curl در ادامه `SIZE` روی دایرکتوری می‌فرستد که 550 می‌گیرد و **exit 78**
می‌دهد؛ در برخی موارد RNFR اصلاً اعمال نمی‌شود. همچنین `curl <root-url>` برای **لیست گرفتن** روی
این سرور کار نمی‌کند (همان SIZE روی دایرکتوری). بنابراین:

- **rename** با Python `ftplib` (دستور خام RNFR/RNTO — پاسخ RNFR باید 350 باشد):
  ```bash
  python scripts\ftp-rename.py --from EducationalPlatform.Morabbi.Infrastructure.dll --to EducationalPlatform.Morabbi.Infrastructure.dll.old1
  python scripts\ftp-rename.py --list                       # راستی‌آزمایی
  python scripts\ftp-rename.py --del "….dll.old1"           # حذف بعد از بالا آمدن اپ
  ```
- **لیست/اندازه** فقط با .NET `FtpWebRequest` (همان تابع Get-RemoteList در ftp-sync.ps1).
- **آپلود** با `curl -T` بی‌مشکله (STOR/RETR سالم است؛ فقط RENAME و LIST روی دایرکتوری خراب‌اند).
- کل فرایند در `scripts/deploy-api-rename-upload.ps1` (۱۲ rename + ۱۲ STOR + verify اندازه + لمس web.config).

> اگر فقط یک فایل جا بیفتد، باینری مخلوط می‌شود و اپ بالا نمی‌آید. نشانهٔ تیپیکال در
> `httpdocs/api/morabi/logs/stdout_*.log`:
> `System.TypeLoadException: Method 'OidcLoginAsync' ... does not have an implementation.`

## ۴) آیا Plesk این هاست دکمهٔ Recycle دارد؟ (پاسخ: نه در این سطح حساب)

با حساب اشتراک (customer) بررسی شد:

| مسیر | نتیجه |
|---|---|
| `https://<panel>:8443/login_up.php` | ✅ پنل باز می‌شود (Obsidian 18.0.83) |
| `/api/v1/version` | ❌ 404 → Plesk REST API برای این حساب غیرفعال است |
| `/tools/server-management` (Tools & Settings / IIS Manager) | ❌ 404 → سطح server/tools بسته است |
| صفحهٔ **.NET Core** سایت | فقط اپ **ریشۀ سایت** (`\httpdocs\api`) را می‌شناسد؛ `/morabi` را لیست نمی‌کند (`hasMorabi=false`). فقط «Edit...» برای env + stdout |
| **Hosting Settings → Save** | ⚠️ باعث recycle **کل Application Pool** می‌شود → `oauth` و بقیۀ اپ‌های همان سایت هم restart می‌شوند |
| ردیف سایت / منوی «...» | هیچ آیتم «Recycle / Restart App Pool» برای این حساب نیست |

پس روش‌های restart به ترتیب ترجیح:
1. **لمس `web.config` همان اپ** (با FTP آپلود مجدد) → ANCM فقط همان اپ را restart می‌کند
   (در حالت عادی جواب می‌دهد؛ اما اگر worker process هنگ کرده باشد هیچ‌کدام از ترفندهای FTP مؤثر نیست).
2. **Plesk → IIS Application Pool → «Recycle»** — ✅ **راه‌حل قطعی (تجربۀ ۱۴۰۴-۱۰-۰۲)**:
   `https://wh035.irandns.com:8443` با همان کاربر FTP لاگین کن → Websites & Domains →
   `api.nehzat128.ir` → «IIS Application Pool for Website» → دکمۀ **Recycle**.
   هر ساب‌دامنه pool اختصاصی خودش را دارد، پس `oauth` و سایت اصلی متأثر نمی‌شوند.
   (نکته: این صفحه از مسیر `cp/domains/<id>/iis-app-pool/settings` هم مستقیم در دسترس است.)
3. **`app_offline.htm`** برای پایین‌آوردن موقت همان اپ (بالا: 503 تعمیرات).
4. **Hosting Settings → Save** در پنل → recycle کل pool (آخرین راه‌حل؛ روی بقیۀ سرویس‌ها هم اثر دارد).

> تجربه: اگر لاگ `stdout_*.log` روی «Application is shutting down...» گیر کرده باشد، یعنی پروسۀ قدیمی
> در `StopAsync` هنگ کرده و هیچ ترفند FTP (لمس web.config، app_offline، rename) آن را آزاد نمی‌کند —
> فقط **Recycle pool** از پنل جواب داد (سلامت اپ بلافاصله برقرار و DLL جدید لود شد).

## ۴-ب) landmine: 403 روی PUT/PATCH/DELETE (ModSecurity در Plesk WAF)

> **ضمائم (تجربۀ ۱۴۰۵-۱۰-۰۸ = ۲۰۲۶-۱۲-۲۹، به‌روز):** دو حالت «بی‌احراز شدن» درخواست روی
> `api.nehzat128.ir` تأیید شد (هر دو **قبل از رسیدن به Kestrel**، هدر Authorization
> حذف می‌شود → اپ ۴۰۱ `دسترسی غیرمجاز است.` می‌دهد؛ بدون لاگ stdout):
> 1. **`multipart/form-data` با Authorization** → بی‌احراز (تست: `-F file=@x.png` → 401،
>    همان توکن روی `POST .../vote` با JSON → صحیح احراز می‌شود).
> 2. **بدنهٔ JSON شامل رشتهٔ base64 پیوستهٔ بلند** (≥۱۰۰ کاراکتر از الفبای base64؛ حتی
>    `A×۲۰۰` یا `x×۲۰۰۰۰` و حتی با پیشوند `!`) در مسیر `.../screenshot` → بی‌احراز.
> **پیشوند `!` کافی نیست** (دقیقاً آزموده شد: `"!"+b64` → ۴۰۱).
>    **درج جداکنندهٔ `-` هر ۶۴ کاراکتر → احراز سالم** (۴۰۰/۲۰۰ سطح‌اپ، حتی با بدنهٔ ۹۷۰KB).
>    مقادیر کوتاه‌تر از ~۱۰۰ کاراکتر هم رد می‌شوند. رفتار حالت‌دار است (احتمال anomaly-score
>    بر اساس IP — یک نمونهٔ ۹۷ کاراکتری یک بار عبور و بار دیگر رد شد)، پس آستانهٔ عددی قابل اتکا نیست.
> 3. **خودِ کاراکتر جداکننده هم مهم است** (آزمایش ۲۰۲۶-۱۲-۲۹): `!` و `.` هر دو الگوی CRS
>    می‌زنند (دنبالۀ base64+`!` یا نقطه‌چین‌های بلند → ۴۰۱ Strip)؛ `-` و `|` عبور می‌کنند.
>
> **قرارداد پروژه:** آپلود اسکرین‌شات بازخورد با JSON و **جداساز `-` هر ۶۴ کاراکتر**
> ارسال می‌شود (`contentBase64: b64.replace(/(.{64})/g, '$1-')`)؛ کنترلر با `SanitizeBase64`
> (حذف هر کاراکتر خارج از الفبای base64) قبل از decode همهٔ جداکننده‌ها را بی‌اثر می‌کند —
> پس تغییر جداکننده در آینده فقط سمت فرانت است.
> مسیر multipart فقط سازگاری dev است و در پروداکشن کار نمی‌کند.
> اگر روزی WAF نرمال‌تر شد، حذف این قرارداد فقط با تست e2e پروداکشن مجاز است.

**نشانه (تجربۀ ۱۴۰۴-۱۲-۰۲):** `POST /api/auth/local` و `GET` سالم‌اند، اما هر درخواست
`PUT/PATCH/DELETE` پاسخ **`HTTP/1.1 403 ModSecurity Action`** با صفحۀ HTML «403 - Forbidden»
می‌دهد و **اصلاً به Kestrel نمی‌رسد** (نه لاگ stdout، نه خطای اپ). ترفندهای `web.config`
(`remove WebDAVModule`، `requestFiltering verbs`) هیچ اثری ندارند — چون بلاکر، ماژول ModSecurity است.

**علت:** در Plesk برای Windows هر دامنه یک تنظیم WAF مستقل دارد. برای `api.nehzat128.ir`
قانون OWASP_CRS **920320** («Only allowed HTTP methods: GET, HEAD, POST») فعال بود و
همۀ متدهای نوشتنی را رد می‌کرد.

**عیب‌یابی:**
```bash
# سرِ پاسخ را ببین: اگر "403 ModSecurity Action" بود → WAF است، نه IIS/اپ
curl.exe -sk -i -X PATCH https://api.nehzat128.ir/morabi/api/tasks/1 -H "Authorization: Bearer <tok>" --data "{}" -o NUL -w "%{http_code}\n"
```
شناسۀ rule در پنل: `Plesk → Web Application Firewall → «ModSecurity Log File»` (audit log) —
در متن لاگ `id "920320"` قابل جست‌وجو است. مسیر مستقیم هر دامنه:
`https://wh035.irandns.com:8443/smb/web-app-firewall/index/id/<domainId>`
(`api.nehzat128.ir` = **494**، `app.nehzat128.ir` = 493، `nehzat128.ir` = 492).

**رفع اعمال‌شده (۱۴۰۴-۱۲-۰۲):** WAF سابکشن `api` از `On` به **`Detection only`** تغییر کرد
→ PATCH/PUT/DELETE به اپ می‌رسند و OWASP همچنان فقط لاگ می‌گیرد (بدون بلاک).
دامنۀ اصلی و `app` روی `On` باقی مانده‌اند. ⚠️ اگر روزی 403 عجیب روی متدهای نوشتنی دیدید،
**اول همین تنظیم را چک کنید**، نه کد اپ.
(بازگرداندن به `On` فقط با استثنا برای متدها مجاز است؛ اگر UI پنل امکان افزودن
`SecRuleUpdateTargetByTag` ندهد، همان Detection only بماند و حفاظت بقیه لایه‌ها — HTTPS،
اعتبارسنجی سرور، لاگ — حفظ شود.)

## ۵) تنظیمات SSO (v3.1.0) روی پروداکشن

`appsettings.Production.json` روی سرور می‌ماند و `Otuh2Bff` در آن **خاموش** است؛ فعال‌سازی فقط با
`<environmentVariables>` داخل `<aspNetCore>` در `httpdocs/api/web.config`:

```xml
<environmentVariable name="Otuh2Bff__Authority"        value="https://api.nehzat128.ir/oauth" />
<environmentVariable name="Otuh2Bff__ClientId"         value="morabbi-service" />
<environmentVariable name="Otuh2Bff__ClientSecret"     value="…" />
<environmentVariable name="Otuh2Bff__FrontendCallbackUrl" value="https://app.nehzat128.ir/morabi/#/auth/callback" />
<environmentVariable name="Otuh2Bff__FrontendLoginUrl"    value="https://app.nehzat128.ir/morabi/#/login" />
<environmentVariable name="Otuh2Bff__RedirectUri"      value="https://api.nehzat128.ir/morabi/api/auth/otuh2/callback" />
```

- `ClientSecret` در `web.config` خودِ otuh2 (`httpdocs/api/oauth/web.config`) به‌صورت
  `Bootstrap__Clients__3__ClientSecret` ذخیره شده؛ همان را بردارید (کلید/سِرِکست در گیت **نویسه‌گذاری نشود**).
- `RedirectUri` را **صریح** ست کنید: روی Plesk تشخیص scheme/host از پروکسی همیشه درست انجام نمی‌شود
  و در otuh2 با `invalid_redirect_uri` (400) می‌خوانید.
- `FrontendCallbackUrl` باید **هش‌روتر** باشد (`#/auth/callback?token=…`)، وگرنه 404 می‌گیرد.

**خروج کامل SSO:** دکمهٔ «خروج از حساب» توکن محلی را پاک می‌کند و `GET /api/auth/otuh2/logout`
را در یک پنجرهٔ کوچک باز می‌کند؛ بک‌اند به `{Authority}/connect/logout` ریدایرکت می‌کند و نشست SSO نهضت
بسته می‌شود (دفعهٔ بعد رمز پرسیده می‌شود). برای این کلاینت **PostLogoutRedirectUri ثبت نشده**، پس
بازگشت خودکار به مربی ممکن نیست و otuh2 به ریشهٔ سایت خودش می‌رود (پنجره بعد از ۴ ثانیه بسته می‌شود).
اگر SSO خاموش باشد، همان اندپوینت `204` می‌دهد و پنجره‌ای باز نمی‌شود.

## ۶) چک‌لیست راستی‌آزمایی (بعد از هر دیپلوی بکند)

```powershell
$api = 'https://api.nehzat128.ir/morabi'
curl.exe -s "$api/api/health"                       # {"status":"ok","service":"morabbi"}
curl.exe -s "$api/api/auth/sso-status"              # {"enabled":true,"loginUrl":"api/auth/login"}
curl.exe -s -o NUL -w "%{http_code} %{redirect_url}\n" "$api/api/auth/login?returnTo=/"   # 302 → /oauth/connect/authorize
curl.exe -s -X POST "$api/api/auth/local" -H 'Content-Type: application/json' `
     -d '{"phone":"09120000001","password":"password123"}' -o NUL -w "local=%{http_code}\n"   # 200
# مسیر خطای callback (بدون نوشتن در DB):
curl.exe -s -o NUL -w "%{http_code} %{redirect_url}\n" "$api/api/auth/otuh2/callback?code=bad&state=bad"  # 302 → #/login?error=…
```

- تست لاگین کامل SSO در پروداکشن **یک رکورد کاربر در DB تولیدی می‌سازد/لینک می‌کند** → فقط با تأیید انجام شود.
  (تست v3.1.0: لاگین با `5843615693` → کاربر `id=36` با نقش admin از claim نقش otuh2؛ ورود مجدد همان رکورد را لینک کرد.)
- اگر اپ بالا نیامد: تازه‌ترین `httpdocs/api/morabi/logs/stdout_*.log` را بخوانید.
- PWA: `frontend/public/sw.js` نسخهٔ `morabbi-v3` — shell **network-first** است، پس باندل جدید با همان اولین ریلود
  سرو می‌شود؛ assetهای هش‌دار cache-first‌اند. برای هر دیپلوی فقط کافی است فایل‌ها را آپلود کنید؛
  (نام `CACHE` را تنها وقتی بالا ببرید که منطق SW عوض شده باشد تا کش‌های قدیمی در `activate` پاک شوند.)
  ⚠️ هرگز `sw.js` را با کش‌کردن در خود SW درگیر نکنید؛ مسیرهای `/sw.js` و `manifest.webmanifest` از interception خارج‌اند.
- کش HTTP روی IIS: `index.html` و `sw.js` هدر `Cache-Control` ندارند (هیچ `web.config` در `httpdocs/app/morabi` نیست).
  اگر خواستید قطعی‌تر شود، `web.config` با `httpProtocol/customHeaders` اضافه کنید — **اول در یک پوشهٔ آزمایشی
  بسنجید**؛ اگر بخش `httpProtocol` روی هاست lock باشد `500.19` می‌گیرید و با حذف فایل برمی‌گردد.

## ۷) بازگشت (Rollback)

هیچ migration دیتابیسی در v3.1.0 نیست؛ بازگشت = آپلود باینری‌های نسخهٔ قبل + حذف ۶ کلید `Otuh2Bff__*`:

```powershell
git -C D:\morabbi worktree add $env:TEMP\mr-old ecc5718
cd $env:TEMP\mr-old\backend; dotnet publish src/EducationalPlatform.Morabbi.API -c Release -r win-x64 --self-contained false -o ..\publish --nologo
# یا ساده‌تر: فایل‌های *.bak<MMdd> همان دیپلوی را با RNTO به نام اصلی برگردانید
# (python scripts\ftp-rename.py --root httpdocs/api --from X.bak1229 --to X)
# سپس با ترفند §۳ فایل‌های قفل‌شده را جایگزین کنید
```

نسخۀ پشتیبان `web.config` اصلی پروداکشن (۵۰۶ بایت، بدون env) در `C:\Users\<you>\AppData\Local\Temp\opencode\prod-web.config` بود؛
پس از هر بار بازیابی، یک کپی نسخهٔ معتبر در جای امن نگه دارید.
