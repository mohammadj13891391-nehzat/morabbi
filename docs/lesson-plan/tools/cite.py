# -*- coding: utf-8 -*-
"""سراج خط‌به‌خط: هر نقل‌قول «...» را با ارجاع ص موجود در همان سطر مقایسه می‌کند.

اجرا:  python docs/lesson-plan/tools/cite.py [نام-فایل.md ...]   (پیش‌فرض: سند مادر ۱)
بستگی: متن کتاب در docs/lesson-plan/tools/_build/tarh-dars-pdf.txt (یا TARH_DARS_TXT).
"""
import os
import re, pathlib, unicodedata, sys

ROOT = pathlib.Path(__file__).resolve().parents[3]
D = ROOT / "docs" / "lesson-plan"
PDF = pathlib.Path(os.environ.get("TARH_DARS_TXT", D / "tools" / "_build" / "tarh-dars-pdf.txt"))
if not PDF.exists():
    raise SystemExit("متن کتاب یافت نشد: %s — اول: python docs/lesson-plan/tools/extract-pdf.py <pdf>" % PDF)
raw = PDF.read_text(encoding="utf-8")
pg, cur = {}, None
for l in raw.split("\n"):
    m = re.match(r"===== PAGE (\d+) =====", l.strip())
    if m:
        cur = int(m.group(1)); pg[cur] = []
    elif cur:
        pg[cur].append(l)


def nz(s):
    s = unicodedata.normalize("NFKC", s)
    s = re.sub(r"[\u0640\u200c\u200d\u200e\u200f\ufeff\u00ad\s\u064b-\u0652\u0670]", "", s)
    for a, b in [("ي", "ی"), ("ك", "ک"), ("ۀ", "ه"), ("ة", "ه"), ("أ", "ا"), ("إ", "ا"), ("آ", "ا"),
                 ("ؤ", "و"), ("یي", "ی"), ("ء", "")]:
        s = s.replace(a, b)
    return s


ALL = {p: nz(" ".join(pg[p])) for p in sorted(pg)}
FA = re.compile("[۰-۹]")
DIG = {"۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
       "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"}


def fold(s):
    return "".join(DIG.get(c, c) for c in s)


def where(frag):
    k = fold(nz(frag))
    if len(k) < 8:
        return None
    hits = [p for p, t in ALL.items() if k in t]
    if hits:
        return hits
    # 12-gram جزئی: کوتاه‌ترین زیررشته‌ای که در کتاب پیدا می‌شود
    best = None
    for n in (14, 12, 10):
        for i in range(0, max(1, len(k) - n + 1)):
            sub = k[i:i + n]
            hp = [p for p, t in ALL.items() if sub in t]
            if len(hp) <= 6 and len(hp) > 0:
                if best is None or len(hp) < len(best[1]):
                    best = (sub, hp)
        if best:
            break
    return best


files = sys.argv[1:] or ["LESSON_PLAN_REFERENCE.md"]
for name in files:
    src = pathlib.Path(name)
    if not src.exists():
        src = D / name
    lines = src.read_text(encoding="utf-8").split("\n")
    print("=" * 24, src.name)
    bad = 0
    for i, l in enumerate(lines, 1):
        # خانۀ آخر ردیف‌های جدولی که با فعلِ راه‌حل شروع می‌شود = «پیشنهاد خودمان»، نه نقل کتاب → بررسی نمی‌شود
        if l.strip().startswith("|"):
            cells = [c for c in l.split("|")[1:-1]]
            if len(cells) >= 4 and re.match(r"^\s*[«]?(افزودن|بازنویسی|اصلاح|بازگرداندن|ویرایش|پیوست|تکمیل|جدول تطبیق|عنوان دوم)", cells[-1]):
                cells[-1] = ""
                l = "|" + "|".join(cells)
        cites = []
        for grp in re.findall(r"(?:^|[\s\|(\[>])ص\s*([۰-۹٠-٩\d]+(?:\s*(?:[–—-]\s*[۰-۹٠-٩\d]+|[،,]\s*[۰-۹٠-٩\d]+|و\s*[۰-۹٠-٩\d]+))*)", l):
            for d in re.findall(r"[۰-۹٠-٩\d]+", grp):
                cites.append(int(fold(FA.sub(lambda m: DIG[m.group()], d))))
            for a, b in re.findall(r"([۰-۹٠-٩\d]+)\s*[–—-]\s*([۰-۹٠-٩\d]+)", grp):
                a = int(fold(FA.sub(lambda m: DIG[m.group()], a)))
                b = int(fold(FA.sub(lambda m: DIG[m.group()], b)))
                cites.extend(range(min(a, b), max(a, b) + 1))
        quotes = [q for q in re.findall(r"«([^»]{10,})»", l)]
        if not (cites and quotes):
            continue
        allowed = set(cites)
        for q in quotes:
            w = where(q)
            if w is None:
                continue
            if isinstance(w, tuple):
                frag, hits = w
            else:
                frag, hits = None, w
            if not hits:
                print("  L%-3d NOMATCH  :: %s" % (i, q[:60]))
                bad += 1
            elif not (set(hits) & allowed):
                print("  L%-3d OFFPAGES cited=%s found=%s%s :: %s" %
                      (i, sorted(allowed), hits, (" frag=%s" % frag) if frag else "", q[:60]))
                bad += 1
    print("  -> %d flagged" % bad)
