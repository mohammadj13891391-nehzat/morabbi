# -*- coding: utf-8 -*-
"""استخراج متن کتاب «اصول و روش طرح‌درس‌نویسی» به فایل متنیِ صفحه‌شماره‌دار.

خروجی (پیش‌فرض): docs/lesson-plan/tools/_build/tarh-dars-pdf.txt  — با نشانک «===== PAGE n =====»
این فایل و PDF در git نیستند (مجوز تکثیر کتاب در سند آمده است); فقط برای سنجش‌های محلی‌اند.

اجرا:
    python docs/lesson-plan/tools/extract-pdf.py "<مسیر PDF کتاب>" [مسیر خروجی]
"""
import pathlib
import sys

from pypdf import PdfReader

ROOT = pathlib.Path(__file__).resolve().parents[3]
BUILD = pathlib.Path(__file__).resolve().parent / "_build"


def main():
    src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    dst = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else BUILD / "tarh-dars-pdf.txt"
    if not src or not src.exists():
        raise SystemExit("PDF داده نشد یا نیست. مثال: python docs/lesson-plan/tools/extract-pdf.py \"C:\\...\\کتاب.pdf\"")
    r = PdfReader(str(src))
    out = ["PAGES: %d" % len(r.pages)]
    for i, pg in enumerate(r.pages):
        out.append("\n===== PAGE %d =====\n" % (i + 1) + (pg.extract_text() or ""))
    txt = "\n".join(out)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(txt, encoding="utf-8")
    print("chars: %d -> %s" % (len(txt), dst))
    print("هم‌نام‌سازی PDF برای سنجش دو استخراج (اختیاری): کپی PDF در %s" % (BUILD / "tarh-dars.pdf"))


if __name__ == "__main__":
    main()
