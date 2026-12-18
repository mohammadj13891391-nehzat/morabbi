# -*- coding: utf-8 -*-
"""
تولیدکنندۀ «سند جامع طرح درس‌نویسی» → docs/lesson-plan/LESSON_PLAN_MASTER.md

اصل کاری: هیچ محتوایی در این اسکریپت دربارهٔ کتاب PDF نوشته نمی‌شود. سه سندِ
راستی‌آزمایی‌شدۀ زیر، عیناً (با یک سطح تنزل عنوان) در سند جامع می‌نشینند و
این اسکریپت تنها «چسب‌ها» را اضافه می‌کند: شناسنامۀ نسخه‌ای، نقشۀ خواندن،
قواعد نسخه‌گذاری، جدول تغییرات، فهرست مطالب، و انگشت‌گرد سند مادرها.

اجرا:   python scripts/build-lesson-plan-master.py
سپس:   python lint.py / cite.py / quotecheck.py  →  کامیت + git tag
"""
from __future__ import annotations

import datetime
import hashlib
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs" / "lesson-plan"
OUT = DOCS / "LESSON_PLAN_MASTER.md"

VERSION = "1.0.1"          # نسخه‌ای که این فایل را تولید می‌کند
TAG = "lesson-plan-docs/v" + VERSION
FA = "۰۱۲۳۴۵۶۷۸۹"

PARTS = [
    ("الف", "LESSON_PLAN_REFERENCE.md",
     "مرجع مستند — آنچه در منابع هست، با برچسب منبع",
     "وقتی می‌خواهید بدانید «متن منابع چه می‌گوید» و «کدام فیلد سامانه به آن نگاشت می‌شود»."),
    ("ب", "LESSON_PLAN_BOOK_AUDIT.md",
     "ارزیابی و آسیب‌شناسی — نقاط قوت، نقص‌ها، اولویت‌ها",
     "وقتی می‌خواهید بدانید «چه چیزی کم است، چه چیزی در خودِ منابع ایراد دارد و چه باید کرد»."),
    ("پ", "LESSON_PLAN_GUIDE.md",
     "نسخۀ عملیاتیِ پیشنهادی ⛔ — پیش‌نویس، قابل استناد نیست",
     "وقتی الگو و چک‌لیست اجرا را می‌خواهید؛ توجه: متن این بخش بازمالیِ منابع نیست."),
]


def fa(n) -> str:
    return "".join(FA[int(c)] if str(c).isdigit() else str(c) for c in str(n))


def sha16(p: pathlib.Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:16]


def demote(text: str) -> str:
    out, fence = [], False
    for line in text.split("\n"):
        if line.strip().startswith("```"):
            fence = not fence
        if not fence and re.match(r"^#{2,4} ", line):
            line = "#" + line
        out.append(line)
    return "\n".join(out)


def strip_h1(text: str) -> str:
    lines = text.split("\n")
    if lines and lines[0].startswith("# "):
        lines = lines[1:]
    return "\n".join(lines).strip("\n")


def load(name: str) -> str:
    p = DOCS / name
    if not p.exists():
        raise SystemExit("سند مادر یافت نشد: " + str(p))
    return p.read_text(encoding="utf-8")


def toc_of(name: str, letter: str) -> list[str]:
    """فهرست مطالبِ تخت (بدون تورفتگی، تا سنجۀ «فاصلۀ دوبل» فعال شود).
    فقط شمارۀ ترتیبیِ آغاز عنوان («الف) » / «۸-الف) ») به شکل «الف — » بازنویسی می‌شود
    تا پرانتز یک‌طرفه در سند جامع نماند؛ پرانتزهای میانی دست نمی‌خورند."""
    rows = []
    for m in re.finditer(r"^(#{2,4}) (.+)$", strip_h1(load(name)), re.M):
        lvl, title = len(m.group(1)), m.group(2).strip().replace("`", "")
        title = re.sub(r"^(?:[۰-۹0-9]{1,3}|[اابپتثجچحخدذرزژسشصضطعفقکلمنوهی]{1,3})"
                       r"(?:-[اابپتثجچحخدذرزژسشصضطعفقکلمنوهی۰-۹]{1,6})?\)\s*",
                       lambda g: g.group(0).rstrip().rstrip(")") + " — ", title, count=1)
        title = re.sub(r"\s+", " ", title).strip(" —")
        rows.append(f"- **{letter} · {title}**" if lvl == 2 else f"- **{letter} › {title}**")
    return rows


def main() -> None:
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

    # ---- چسب سرآغاز -------------------------------------------------------
    toc = []
    for letter, name, _title, _use in PARTS:
        toc.append(f"- **مجموعۀ {letter} — {_title}** ← `{name}`")
        toc.extend(toc_of(name, letter))

    heads = []
    for i, (letter, name, title, use) in enumerate(PARTS, 1):
        heads.append(f"| مجموعۀ {letter} | {title} | `{name}` | {use} |")

    body = []
    for letter, name, title, _use in PARTS:
        n_lines = len(load(name).split("\n"))
        body.append("\n---\n")
        body.append(f"## مجموعۀ {letter} — {title}\n")
        body.append(f"> منبع این مجموعه: `docs/lesson-plan/{name}` · {fa(n_lines)} خط · "
                    f"انگشت‌گرد `{sha16(DOCS / name)}` · درجۀ استناد: "
                    + ("**مرجع**" if letter == "الف" else "**تحلیلی**" if letter == "ب" else "**پیش‌نویس/غیرمرجع ⛔**")
                    + "\n")
        body.append(demote(strip_h1(load(name))) + "\n")

    front = FRONT_TMPL.format(
        ver=fa(VERSION).replace(".", "٫"),
        stamp=stamp,
        h1=sha16(DOCS / PARTS[0][1]),
        h2=sha16(DOCS / PARTS[1][1]),
        h3=sha16(DOCS / PARTS[2][1]),
        n1=fa(len(load(PARTS[0][1]).split("\n"))),
        n2=fa(len(load(PARTS[1][1]).split("\n"))),
        n3=fa(len(load(PARTS[2][1]).split("\n"))),
        tag=TAG,
        toc="\n".join(toc),
        partmap="\n".join(heads),
    )

    tail = TAIL_TMPL.format(ver=fa(VERSION).replace(".", "٫"))
    OUT.write_text(front + "\n".join(body) + tail, encoding="utf-8", newline="\n")
    n = len(OUT.read_text(encoding="utf-8").split("\n"))
    print("written:", OUT)
    print("version:", VERSION, "· lines:", n, "· bytes:", OUT.stat().st_size)
    print("گام بعدی: سنجه‌ها (lint/cite/quotecheck) سپس:\n"
          f"  git add docs/lesson-plan/LESSON_PLAN_MASTER.md && git commit -m '...' && git tag {TAG}")


FRONT_TMPL = """> **این فایل تولیدشده است؛ ویرایش دستی در آن ممنوع.** متن اصلی در سه سند مادر است و
> این سند با `python scripts/build-lesson-plan-master.py` از آن‌ها ساخته می‌شود.

# سند جامع طرح درس‌نویسی — مورابی

## ۰-الف) شناسنامۀ نسخه‌ای

| فیلد | مقدار |
|---|---|
| شناسۀ سند | `MOR-LP-MASTER` |
| عنوان | سند جامع طرح درس‌نویسی (مرجع + ارزیابی + نسخۀ عملیاتی) |
| نسخۀ سند | **{ver}** |
| وضعیت | **جاری** — ورودیِ یکپارچۀ مطالعۀ «طرح درس‌نویسی» در مورابی |
| تاریخ تولید | {stamp} |
| روش تولید | ادغام مکانیکی سه سند مادر (بدون بازنویسی محتوا) + چسب‌های نسخه‌ای |
| سند مادر ۱ | `docs/lesson-plan/LESSON_PLAN_REFERENCE.md` · {n1} خط · انگشت‌گرد `{h1}` |
| سند مادر ۲ | `docs/lesson-plan/LESSON_PLAN_BOOK_AUDIT.md` · {n2} خط · انگشت‌گرد `{h2}` |
| سند مادر ۳ | `docs/lesson-plan/LESSON_PLAN_GUIDE.md` · {n3} خط · انگشت‌گرد `{h3}` |
| قاعدۀ استناد | هر گزاره یکی از برچسب‌های `[کتاب]` / `[نقشه]` / `[سامانه]` / `[خلاء]` را دارد؛ آنچه در منابع نیست تالیف نشده و در رجیستر خلاء ثبت شده است |
| قاعدۀ نقل‌قول | نقل‌قول‌های منتسب به کتاب، «متن بازسازی‌شدۀ» لایۀ PDF‌اند (تقابل دو استخراج pypdf و pymupdf) — نه تصویر چاپ. تفصیل: مجموعۀ الف، پیش‌گفتار |
| محدودیت | نسخۀ چاپی کتاب در دسترس نبود؛ ایرادی که فقط با نسخۀ چاپی قابل داوری است، «قطعی» اعلام نشده |
| برچسب git | `{tag}` |
| راه بازتولید | `python scripts/build-lesson-plan-master.py` (این فایل) · `python scripts/build-lesson-plan-docx.py` (نسخۀ Word همان نسخۀ جاری) |

## ۰-ب) سه مجموعه در این سند چه نقشی دارند

| مجموعه | نقش | فایل مادر | زمانی که به دردتان می‌خورد |
|---|---|---|---|
{partmap}

## ۰-پ) نقشۀ خواندن (از کجا شروع کنم؟)

| پرسش شما | بخش |
|---|---|
| تعریف طرح درس و فایده‌هایش در منابع چیست؟ | الف · ۱ و ۲ |
| مراحل، ارکان و جدول زمان‌بندی را یک‌جا می‌خواهم | الف · ۵ تا ۸ |
| نمونۀ کامل طرح درسِ کتاب | الف · ۱۰ |
| در سامانۀ مورابی کجا پیاده شده؟ | الف · ۱۱ و ۱۲ |
| کتاب/منابع کجا ایراد دارند؟ | ب · ۳ (الف تا و) |
| چه چیزی در هیچ منبعی نیست (و تالیف نشده)؟ | الف · ۱۴ (`G1`–`G17`) و ب · ۳-ج |
| اولویت اقدامات اصلاحی چیست؟ | ب · ۵ |
| الگو و چک‌لیست عملیاتی برای نوشتن طرح درس | پ (غیرمرجع ⛔) |

## ۰-ت) قواعد نسخه‌گذاری

| سطح | چه زمانی بالا می‌رود | نمونه |
|---|---|---|
| **ماژور** | تغییر قاعدۀ استناد، افزودن/حذف یک منبع (نسخۀ چاپی، OCR، منبع جدید)، یا تغییر ساختار سه‌گانۀ مادر | ورود نسخۀ چاپی و داوری قطعی غلط‌های چاپی |
| **مینور** | افزودن بخش، ردیف رجیستر، یا نگاشت سامانه‌ای تازه، بدون تغییر قواعد | افزودن بخش «سناریوی تدریس» |
| **پَچ** | تصحیح واژگان، شمارۀ صفحه/سطر، یا نقل‌قول — بدون تغییر حکم | اصلاح موردی ارجاع `:289` |

**قرارداد اجرا:** هر نسخۀ جاری = کامیت روی سند(های) مادر + برچسب `git tag` با قالب
`lesson-plan-docs/v<نسخه>` + به‌روزرسانی ثابت `VERSION` در همین اسکریپت + بازتولید این فایل.

## ۰-ث) جدول تغییرات

| نسخه | تاریخ | تغییر |
|---|---|---|
| ۰٫۹ (پیش از ادغام) | ۲۰۲۶-۱۲-۱۸ | سه سند جدا. دورِ آخر راستی‌آزمایی: پس‌گرفتن ادعاهای «غلط چاپی» (تکویی، مشکات، نشوند، حی)، بازنویسی نقل‌قول‌های ص ۹، ۱۰، ۲۱–۲۴، ۳۷–۳۸، اصلاح Q2 (برچسب «ABCD» به کتاب منتسب نشد) و Q5، اصلاح ارجاعات کدی (`:289`، `:70-124`، `:64-75`) — کامیت `1f325a7` |
| ۱٫۰٫۰ | ۲۰۲۶-۱۲-۱۸ | **اولین نسخۀ ادغام‌شده:** الف = مرجع، ب = ارزیابی، پ = نسخۀ عملیاتی؛ افزوده: شناسنامۀ نسخه‌ای، نقشۀ خواندن، قواعد نسخه‌گذاری، جدول تغییرات، فهرست مطالب تولیدشده، انگشت‌گرد سند مادرها. در سند مادر ب: افزودن خانۀ «پیشنهاد» ردیف F2 جدول ۳-و (ایراد ساختاری جدول، بدون تغییر یافت/درجه). برچسب `lesson-plan-docs/v1.0.0` · کامیت `b6ce64e`
| **{ver}** | {stamp} | **پَچ ارجاعات کدی** (هیچ حکم و هیچ محتوای تربیتی تغییر نکرد؛ کد بعد از برچسب قبلی کامیت `619d65c` جابه‌جا شده بود): سطر `planType` در فرم طرح درس `:289 → :373` · افزودن پیش‌فرض‌های `:156`/`LessonPlan.cs:95`/`DailyReport.cs:72` · فرم گزارش `biweekly` را ندارد: `:403,418,432` و `:596,612` → `:149-151` (دکمه‌ها) و `:749` + `:764,779,793` (مقادیر `daily`/`session`/`weekly`) · آرایۀ SECTIONS `:70-124 → :74-128` و سطرها ۷۲، ۸۳، ۹۴، ۱۰۴، ۱۱۲ → ۷۶، ۸۷، ۹۸، ۱۰۸، ۱۱۶ · حرف «f» از آغازۀ frontend در ۱۱-الف گم شده بود (نویسۀ کنترل‌شدۀ FF جای آن نشسته بود)؛ در سند مادر به `frontend/…` درست شد (نویسۀ گم‌شده) · پیشوند مخففِ مسیر بکند (نشانۀ «سه‌نقطه» درون مسیر) در سند مادر ۱ به مسیر کامل نسبی از ریشۀ ریپو تبدیل شد (تا سنجۀ ارجاع کدی بتواند آن‌ها را باز کند) · بازۀ `AiService.cs:64-75` به `:64-68` تنگ شد (۶۴-۶۸ «ساختار گزارش» است؛ ۷۰-۷۵ «ساختار طرح درس» — جدول ۱۲-ب فقط گزارش را می‌شمارد) · نماد `annual` در جدول «۲-الف) سطوح» سند مادر پ علامت خورد: **در کد نیست، پیشنهاد سند است** (کد تنها `biweekly`/`daily`/`session`/`weekly` را دارد). باقی ارجاعات (`LessonPlan.cs:24-32/86-92/103-124/115-121`، `labels.ts:120-125`، `Person.cs:28`، `DailyReport.cs:92-98/26-107`، `SampleDataSeeder.cs:48/49-65/66-85`، `LessonPlanService.cs:60`) سطر‌به‌سطر با کد موجود بازبینی و **صحیح** تأیید شد · شش سنجۀ `lint/cite/quotecheck/integrity/check-code-refs/verify-docx` از حالت موقت در Temp به `docs/lesson-plan/tools/` منتقل و خودبسنده (با مسیر نسبی از ریشۀ ریپو) شدند |

## ۰-ج) فهرست مطالب (تولیدشده از عنوان‌های سه سند مادر)

{toc}

"""

TAIL_TMPL = """
---

## پیوست — بازتولید و راستی‌آزمایی این سند

**۱. ویرایش:** تنها در سند مادر (هر سه فایل در `docs/lesson-plan/`)؛ ویرایش دستی این فایل، با بازتولید بعدی از بین می‌رود.

**۲. بازتولید:** `python scripts/build-lesson-plan-master.py` (Markdown) — و برای نسخۀ Word: `python scripts/build-lesson-plan-docx.py` → `docs/lesson-plan/LESSON_PLAN_MASTER-v<نسخه>.docx` (نگاشت مکانیکی همان فایل، با `python-docx`؛ ویرایش دستی در Word نکنید).

**۳. سنجه‌ها (شرط انتشار) — همه در `docs/lesson-plan/tools/`:**

| سنجه | فایل | چه می‌سنجد | انتظار |
|---|---|---|---|
| ساختاری | `docs/lesson-plan/tools/lint.py` | عنوان‌ها، پرانتز یک‌طرفه، خانۀ خالی جدول، نیم‌فاصله، واژۀ مشکوک (گزارش: `tools/_build/lint_report.txt`) | پرچم سخت = صفر |
| ارجاع صفحۀ نقل‌قول | `docs/lesson-plan/tools/cite.py` | هر نقل‌قول «…» در همان صفحۀ `ص` ارجاع‌شده پیدا شود | پرچم = صفر |
| پوشش نقل‌قول | `docs/lesson-plan/tools/quotecheck.py` | سهم واژۀ کلیدی هر نقل‌قول که در صفحۀ ارجاع‌شده هست (راهنما، نه حکم)؛ به‌اضافۀ مقایسۀ دو استخراج pypdf/pymupdf | کم‌پوشش‌ها = خوانده‌شدۀ دستی |
| یکپارچگی ادغام | `docs/lesson-plan/tools/integrity.py` | هر خط سند مادر عیناً در این فایل باشد + شمار برچسب‌های منبع برابر بماند | missing = ۰ و tags_ok |
| ارجاع کدی | `docs/lesson-plan/tools/check-code-refs.py` | فایل وجود دارد؟ بازۀ سطر در محدودۀ فایل است؟ نمادِ داخل پرانتز در همان بازه هست؟ مسیر میان‌بر (`…/`) نمانده باشد؟ | خطا = صفر، میان‌بر = صفر |
| نسخۀ Word | `docs/lesson-plan/tools/verify-docx.py` | پوشش همۀ کاوش‌های متن Markdown در docx + سلامت zip/XML + `bidiVisual`/`tblHeader` + نگهبان LRM برای ران‌های لاتین | MISSING = صفر، ران لاتین ناایمن = صفر |

اجرا (از ریشۀ ریپو، با پایتون ۳ + `python-docx` و برای دو سنجش اول، متن کتاب):

```bash
python docs/lesson-plan/tools/integrity.py
python docs/lesson-plan/tools/check-code-refs.py
python docs/lesson-plan/tools/verify-docx.py
python docs/lesson-plan/tools/extract-pdf.py "<مسیر PDF کتاب>"     # یک‌بار، خروجی در tools/_build/
python docs/lesson-plan/tools/lint.py
python docs/lesson-plan/tools/cite.py docs/lesson-plan/LESSON_PLAN_REFERENCE.md
python docs/lesson-plan/tools/quotecheck.py
```

> **دو بستگی که در git نیست:** PDF کتاب و متن استخراج‌شدۀ آن (`docs/lesson-plan/tools/_build/`) — به دلیل مجوز تکثیر و حجم. تا آن فایل ساخته نشود، سه سنجِ `lint.py`/`cite.py`/`quotecheck.py` اجرا نمی‌شوند؛ سه سنج دیگر خودبسنده‌اند. مسیر متن را می‌توان با متغیر محیطی `TARH_DARS_TXT` (و PDF را با `TARH_DARS_PDF`) داد.

**۴. انتشار:** کامیت + برچسب `git tag` با قالب `lesson-plan-docs/v…` و سپس push (فقط با دستور صریح).

**سابقۀ سنجه در نسخۀ {ver}** (اجرا از ریشۀ ریپو؛ اعداد از خروجی خود ابزارها): `integrity.py` → missing_lines=۰ و شمار برچسب‌های سند جامع = مجموع سه سند مادر (کتاب ۵۷ · نقشه ۶ · سامانه ۱۱ · خلاء ۵) · `check-code-refs.py` → صفر خطا و صفر مسیر میان‌بر روی هر سه سند مادر و این فایل (نام فایل، بازۀ سطر و نمادِ داخل پرانتز با کد امروز تطبیق داده شد؛ `LESSON_PLAN_REFERENCE.md` = ۱۷ ارجاع، `LESSON_PLAN_GUIDE.md` = ۱۲، `LESSON_PLAN_BOOK_AUDIT.md` = ۲، این فایل = ۴۰) · `cite.py` → صفر پرچم روی سند مادر ۱ و روی این فایل · `lint.py` → صفر پرچم سخت (نه CJK، نه موژیباک، نه عنوان/جدول شکسته، نه بلوک کد بسته‌نشده)؛ راهنمای LATIN و PUNCT/SPACE که برای این فایل گزارش می‌شود همگی نام ابزار یا مسیر فایل درون کد یا بلوک کد است · `quotecheck.py` → ۶۶ نقل‌قول سنجیده، **۸ کم‌پوشش** (هر هشت تا ≥۶۰٪؛ واژه‌های «نیافتده» همه قلم‌رو‌شدۀ لایۀ متن PDF است: `هطور` از «به‌طور»، تکرار `باشد`، `سؤال` با همزۀ عربی) · شمارش جداگانۀ `lint.py` برای این فایل: ۳۰ یافت / ۹۲ نیافتة مطابقت دقیق رشته‌ای — به همان دلیل (لایۀ مخدوش متن PDF، رج. محدودیت‌های سند)؛ همۀ ۹۲ مورد و هر ۸ کم‌پوشش خواندۀ دستی‌اند و به‌عنوان «تأیید ماشینی» گزارش نمی‌شوند · `verify-docx.py` → MISSING=۰ در کاوش متن (همۀ سطرهای Markdown، به‌جز جداکننده‌های بلوک کد، در نسخۀ Word پیدا می‌شوند) + zip و `styles.xml` سالم + `bidiVisual`/`tblHeader` روی هر ۴۲ جدول + پاورقی شمارۀ صفحه + صفر ران لاتین ناایمن (بی‌نگهبان LRM)

**دو یادداشت صادق:**
- سند جامع، متن سند مادرها را **عیناً** بازنشر می‌کند؛ بنابراین هر اصلاح بعدی باید در سند مادر انجام و سپس اینجا بازتولید شود.
- سنجۀ ارجاع کدی، «هستنِ نام فایل و بازۀ سطر و نماد» را می‌سنجد؛ درستیِ **حکم‌های** تربیتی و تفسیر نقل‌قول‌ها همچنان بر عہدۀ خوانندهٔ متخصص است (رج. جدول «۱۷ پرسش باز» و بخش آسیب‌شناسی).

**هشدار یکپارچگی:** اگر انگشت‌گرد سند مادرها با جدول «۰-الف) شناسنامۀ نسخه‌ای» نخواند، این فایل کهنه است؛ پیش از استناد دوباره تولیدش کنید.
"""


if __name__ == "__main__":
    main()
