# سنجه‌های اسناد طرح‌درس

ابزارهایی که «سند جامع طرح‌درس‌نویسی» و نسخۀ Word آن را **بازسنجی‌شدنی** نگه می‌دارند.
همۀ مسیرها نسبی از ریشۀ ریپو محاسبه می‌شوند (`parents[3]` از این پوشه)، پس از هر پوشه‌ای قابل اجرا هستند.

## اجرا (از ریشۀ ریپو)

```bash
python docs/lesson-plan/tools/integrity.py           # یکپارچگی ادغام (خودبسنده)
python docs/lesson-plan/tools/check-code-refs.py     # ارجاعات کدی (خودبسنده)
python docs/lesson-plan/tools/verify-docx.py         # نسخۀ Word (خودبسنده)
python docs/lesson-plan/tools/lint.py                # ساختاری — به متن کتاب نیاز دارد
python docs/lesson-plan/tools/cite.py                # صفحۀ نقل‌قول‌ها — به متن کتاب نیاز دارد
python docs/lesson-plan/tools/quotecheck.py          # پوشش نقل‌قول‌ها — به متن کتاب نیاز دارد
```

پیش‌نیاز پایتون: `python-docx` (برای `verify-docx.py`)، `pypdf` (برای `extract-pdf.py`)، `pymupdf` (برای `quotecheck.py` و برای شمارۀ صفحۀ واقعیِ فهرست در `scripts/build-lesson-plan-docx.py --pagemap`).

## بستگی‌ای که در git نیست

سه سنجِ آخر به **متن کتاب «اصول و روش طرح‌درس‌نویسی»** نیاز دارند. خود PDF و متن استخراج‌شدۀ آن به دلیل مجوز تکثیر و حجم در مخزن نیستند؛ یک‌بار بسازید:

```bash
python docs/lesson-plan/tools/extract-pdf.py "C:\...\اصول و روش نگارش طرح درس.pdf"
# خروجی: docs/lesson-plan/tools/_build/tarh-dars-pdf.txt  (با نشانک «===== PAGE n =====»)
```

- `docs/lesson-plan/tools/_build/` در `.gitignore` است (خروجی‌های محلی: متن کتاب، PDF هم‌نام‌شده، `lint_report.txt`).
- مسیر دلخواه با متغیر محیطی: `TARH_DARS_TXT` (متن) و `TARH_DARS_PDF` (PDF، برای سنجش دوم `quotecheck.py`).
- اگر PDF داده نشود، `quotecheck.py` مقایسۀ دو استخراج را بی‌اثر می‌کند و فقط متن `TARH_DARS_TXT` را می‌سنجد (این محدودیت را در خروجی اعلام می‌کند).

## جدول سنجه‌ها

| فایل | چه می‌سنجد | شرط قبول |
|---|---|---|
| `integrity.py` | هر خط سطرِ سند مادر عیناً در `LESSON_PLAN_MASTER.md` باشد (عنوان‌ها با یک `#` اضافه) + شمار برچسب‌های `[کتاب]/[نقشه]/[سامانه]/[خلاء]` در بدنهٔ ادغام‌شده = مجموع سه سند مادر | `missing_lines=0` و `tags_ok=True` · کد خروج ۰ |
| `check-code-refs.py` | در هر ارجاع `file.ts|cs:سطر`: فایل در `backend/src`، `backend/tests`، `frontend/src`، `scripts`، `docs` پیدا می‌شود؟ بازه از پایان فایل بیرون نیست؟ نمادِ داخل همان بند در همان بازه هست؟ مسیر میان‌بر (`…/`) باقی مانده؟ | خطا = صفر، میان‌بر = صفر · کد خروج ۰ |
| `verify-docx.py` | (۱) همۀ سطرهای Markdown (به‌جز جداکنندۀ بلوک کد) در متن docx پیدا شوند (۲) zip و `document.xml`/`styles.xml` سالم، `bidiVisual`+`tblHeader` روی جدول‌ها، پردۀ پاورقی `PAGE`/`NUMPAGES` (۳) هیچ رانِ لاتین خالصی `w:rtl=1` نگیرد و هر ران لاتین نگهبان `LRM` یا فونت `Consolas` داشته باشد (۴) فیلد واقعی `TOC \\o "1-4"` باشد، هر قلمِ فهرست نقطه‌چین + شمارۀ صفحۀ فارسی داشته باشد (نه `…`)، و جهت هر پاراگراف سایه‌دار با «نخستین نویسۀ قوی»اش یکی باشد | `MISSING=0`، ران ناایمن = صفر، جهت نادرست = صفر، `with page = dot-leader tabs`، `RESULT: OK` · کد خروج ۰ |
| `lint.py` | CJK/موژیباک، پرانتز و گیومک یک‌طرفه، خانۀ خالی جدول، عنوان تکراری/شکسته، بلوک ``` بسته‌نشده، نیم‌فاصله و واژۀ مشکوک. بلوک کد از سنجش‌های نگارشی مستثناست | پرچم **سخت** = صفر (راهنماهای `LATIN`/`PUNCT/SPACE` در متنی که پر از نام فایل و کد است، انتظار می‌روند). گزارش: `tools/_build/lint_report.txt` |
| `cite.py` | هر نقل‌قول «…» باید در صفحۀ `ص` ارجاع‌شدۀ همان سطر پیدا شود | پرچم = صفر (روی سند مادر ۱؛ روی سند جامع به‌خاطر لایۀ مخدوش متن PDF، not-found کاذب طبیعی است — رج. محدودیت‌های سند) |
| `quotecheck.py` | سهم واژه‌های کلیدی هر نقل‌قول که در صفحۀ ارجاع‌شده هست (راهنما، نه حکم) | کم‌پوشش‌ها تک‌تک خواندۀ دستی شوند؛ در سند جامع به‌عنوان «تأیید ماشینی» گزارش نمی‌شوند |

## ترتیب انتشار (همان پیوستِ سند جامع)

1. ویرایش **فقط** در سه سند مادر (`LESSON_PLAN_REFERENCE.md` · `LESSON_PLAN_BOOK_AUDIT.md` · `LESSON_PLAN_GUIDE.md`).
2. `python scripts/build-lesson-plan-master.py` → `docs/lesson-plan/LESSON_PLAN_MASTER.md`
3. `python scripts/build-lesson-plan-docx.py --pagemap` → `docs/lesson-plan/LESSON_PLAN_MASTER-v<نسخه>.docx`
   - `--pagemap` دو‌گذره است: گذر ۱ نسخۀ موقت را با Word به PDF تبدیل می‌کند (`tools/_build/pass1-*.pdf`)، صفحۀ هر عنوان را استخراج و در `tools/_build/pagemap.json` می‌نویسد؛ گذر ۲ همان شمارات را در قلم‌های فیلد `TOC` می‌درج می‌کند (با `dirty=1`، پس Word با F9 یا بازکردن سند خودشان را تازه می‌کند).
   - اگر Word یا `pymupdf` نباشد، فهرست **بی‌شماره** (با `…`) ساخته می‌شود و `verify-docx.py` همان را می‌گیرد.
   - برای بازتولید صرفِ فایل (بدون رندر) `--pagemap` را حذف کنید: شمارۀ ذخاره‌شدۀ بار قبل استفاده می‌شود.
4. شش سنج بالا (هر سه خودبسنده باید کد خروج ۰ بدهند).
5. کامیت + برچسب `lesson-plan-docs/v<نسخه>`؛ push فقط با دستور صریح.

> نسخۀ Word **نگاشت مکانیکی** همان Markdown است: در Word دستی ویرایش نکنید، چون با بازتولید بعدی از بین می‌رود و `verify-docx.py` دیگر نمی‌خواند.
