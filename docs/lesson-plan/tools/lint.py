# -*- coding: utf-8 -*-
"""سنجۀ ساختاری اسناد طرح‌درس (عنوان‌ها، پرانتز یک‌طرفه، خانۀ خالی، نیم‌فاصله، واژۀ مشکوک).

اجرا:  python docs/lesson-plan/tools/lint.py
خروجی: docs/lesson-plan/tools/_build/lint_report.txt
بستگی: متن کتاب (برای دو سنجش پایانی) — اگر نبود، با extract-pdf.py ساخته می‌شود:
       python docs/lesson-plan/tools/extract-pdf.py "<مسیر PDF کتاب>"
       یا متغیر محیطی TARH_DARS_TXT به مسیر فایل متن نشانده شود.
"""
import os
import re, pathlib, unicodedata, json, collections

ROOT = pathlib.Path(__file__).resolve().parents[3]
DOCS = ROOT / "docs" / "lesson-plan"
PDF = pathlib.Path(os.environ.get("TARH_DARS_TXT", DOCS / "tools" / "_build" / "tarh-dars-pdf.txt"))
OUT = DOCS / "tools" / "_build" / "lint_report.txt"
report = []

# شمارۀ ترتیبیِ یک‌طرفۀ فارسی که بند نمی‌شود: «الف) …» / «ب) …» در میان سطر، و «۰) …» / «۳-الف) …» در آغاز سطر
_LET = "ابپتثجچحخدذرزژسشصضطعفقکلمنوهی"
ENUM_PAREN = re.compile("(?:(?<=^)|(?<=[\\s|>]))(?:الف|هـ|[" + _LET + "]{1,3})\\)")
ENUM_HEAD = re.compile("(?:#{1,3}\\s*)?[0-9\\u06f0-\\u06f9]{1,3}(?:[-\\u200c\\u2010-\\u2015][ا" + _LET + "]{1,3})?\\)")


def parens_balanced(line):
    """True اگر ( و ) جفت‌جفت باشند؛ شمارۀ ترتیبیِ یک‌طرفۀ فارسی شمارده نمی‌شود."""
    s = line
    depth = i = 0
    while i < len(s):
        if depth == 0 and (ENUM_PAREN.match(s, i) or ENUM_HEAD.match(s, i)):
            i = (ENUM_PAREN.match(s, i) or ENUM_HEAD.match(s, i)).end()
            continue
        c = s[i]
        if c == "(":
            depth += 1
        elif c == ")":
            if depth == 0:
                return False
            depth -= 1
        i += 1
    return depth == 0


def say(s=""):
    report.append(s)


# ---------- load & normalize ----------
AR_MAP = {"ي": "ی", "ك": "ک", "ة": "ه", "أ": "ا", "إ": "ا", "آ": "ا", "ؤ": "و", "ئ": "ی", "ى": "ی"}
DIAC = "".join(["\u064b", "\u064c", "\u064d", "\u064e", "\u064f", "\u0650", "\u0651", "\u0652", "\u0670", "\u0640",
                "\u200c", "\u200d", "\u200e", "\u200f", "\ufeff", "\u00ad", "\u202a", "\u202c", " "])
PDIG = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


def norm(s):
    s = unicodedata.normalize("NFKC", s)
    for a, b in AR_MAP.items():
        s = s.replace(a, b)
    s = s.translate(PDIG)
    s = re.sub(r"[^0-9A-Za-z\u0600-\u06FF]", "", s)
    return s


if not PDF.exists():
    raise SystemExit(
        " متن کتاب یافت نشد: %s\n"
        "  ابتدا:  python docs/lesson-plan/tools/extract-pdf.py \"<مسیر PDF کتاب>\"" % PDF)
raw = PDF.read_text(encoding="utf-8")
pages, cur = {}, None
for line in raw.split("\n"):
    m = re.match(r"===== PAGE (\d+) =====", line.strip())
    if m:
        cur = int(m.group(1)); pages[cur] = []
    elif cur:
        pages[cur].append(line)
pg = {i: norm(" ".join(v)) for i, v in pages.items()}
say("PDF pages: %d  normalized chars: %d" % (len(pg), sum(len(v) for v in pg.values())))
say()

FA = "\u060c"   # ٬
# ---------- per-file lint ----------
TYPHS = {
    "دست‌یابی": "دستیابی", "دست یابی": "دستیابی",
    "حوزۀ": "حوزۀ/حوزۀ?", "ساعی": "صاعی?",
    "قرارد اده": "قرارداد", "مي‌": "می‌", "مى": "می",
    "ایشان": "?", "که‌تر": "بیشتر?", "بخواد": "بخواهد",
    "میشود": "می‌شود", "میکند": "می‌کند", "می‌کند": "",
    "بهتر": "", "سطوح": "", "خصوصا": "خصوصاً",
    "ذخیره‌سازی": "", "سريعه": "سریع?", "سريعتي": "سرعتی?",
    "نیمه‌سرع": "", "استقامت": "", "طرح": "",
    "جدای": "جدا", "جدید": "", "تقسیم‌بند": "",
    "مربوطه": "مربوطه (عامیانه)", "رویکردی": "", "نمودار": "",
    "اجازۀ": "اجازۀ", "انتساب": "", "منسب": "",
    "ارائه‌شه": "ارائه‌شده", "عرضه‌شه": "عرضه‌شده",
    "گفته‌شه": "گفته‌شده", "نوشته‌شه": "نوشته‌شده",
    "بخش‌های‌غایب": "-",
    "چونان‌که": "چنان‌که", "چونان": "چنان?",
    "حین": "", "ضمنی": "", "زمینه": "",
}
for f in sorted(DOCS.glob("*.md")):
    text = f.read_text(encoding="utf-8")
    raw_lines = text.split("\n")
    # بلوک کد (``` … ``` یا ~~~ … ~~~) از سنجش‌های نگارشی مستثناست؛
    # فقط سنجش ۱ و ۲ (CJK/موژیباک) روی خط خام هم اجرا می‌شود.
    lines, in_fence = [], False
    for l in raw_lines:
        if re.match(r"^\s*(```|~~~)", l):
            in_fence = not in_fence
            lines.append("")
            continue
        lines.append("" if in_fence else l)
    if in_fence:
        say("!! UNCLOSED-FENCE: بلوک ``` در پایان فایل بسته نشده (سنجش‌های نگارشی قطع شده‌اند)")
    say("=" * 70)
    say("FILE: %s   (%d lines, %d chars)" % (f.name, len(raw_lines), len(text)))
    say("=" * 70)

    # 1) CJK / exotic scripts
    for i, l in enumerate(raw_lines, 1):
        bad = re.findall(r"[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff]", l)
        if bad:
            say("L%d CJK/other-script: %r  || %s" % (i, "".join(bad), l[:90]))

    # 2) mojibake
    for i, l in enumerate(raw_lines, 1):
        if re.search(r"[\u00c2\u00e2\u00e0][\u0080-\u00bf]", l):
            say("L%d MOJIBAKE: %s" % (i, l[:80]))

    # 3) latin words inside persian prose (outside backticks)
    for i, l in enumerate(lines, 1):
        stripped = re.sub(r"`[^`]*`", " ", l)
        stripped = re.sub(r"\b(https?|www)\b[^\s]*", " ", stripped)
        words = re.findall(r"[A-Za-z]{2,}", stripped)
        words = [w for w in words if w.lower() not in
                 {"pdf", "md", "http", "https", "docs", "src", "app", "frontend", "backend", "cs", "ts",
                  "json", "less", "plan", "lesson", "type", "report", "daily", "session", "weekly",
                  "biweekly", "annual", "seed", "seeder", "more", "end", "q", "a", "b", "c", "d", "e", "f", "g"}]
        if words:
            say("L%d LATIN-IN-PROSE %s :: %s" % (i, words, l[:110]))

    # 4) spacing/punctuation issues
    for i, l in enumerate(lines, 1):
        prob = []
        if " ," in l or "  " in re.sub(r"\| ", "", l) and "  " in l.replace("   ", " "):
            pass
        if re.search(r" [\.\,\;\:\!\?]", l) or " ،" in l or " ؛" in l or " . " in l:
            prob.append("space-before-punct")
        if re.search(r"[\u060c\.][^\s\)\*`|]", l):
            prob.append("no-space-after-punct")
        if "  " in l and not l.strip().startswith("|"):
            prob.append("double-space")
        if l.endswith(" ") or l.endswith("\u200c"):
            prob.append("trailing-space")
        if re.search(r"[\u060f\u061b]", l) and False:
            pass
        if re.search(r"(\u0648|\u0645)\u200c(?=[\u0627-\u06cc]{1,3}\b)\S*\u200c", l):
            pass
        if prob:
            say("L%d PUNCT/SPACE %s :: %s" % (i, prob, l[:110]))

    # 5) unbalanced quotes / brackets / backticks
    for i, l in enumerate(lines, 1):
        if l.count("\u00ab") != l.count("\u00bb"):
            say("L%d UNBALANCED-GUILLEMETS (%d/%d) :: %s" % (i, l.count("\u00ab"), l.count("\u00bb"), l[:110]))
        if not parens_balanced(l):
            say("L%d UNBALANCED-PAREN :: %s" % (i, l[:110]))
        if l.count("`") % 2:
            say("L%d ODD-BACKTICK :: %s" % (i, l[:110]))

    # 6) half-space candidates (book-style verbs written fully spaced in our own prose)
    for i, l in enumerate(lines, 1):
        # negative lookbehind: صرف‌نظر از مواردی که پیشوند به‌وسیلۀ نیم‌فاصله به واژۀ قبل چسبیده (مثل «قابل‌فهم‌تر شود»)
        for m in re.finditer(r"(?<![\u0600-\u06FF\u200c\u200d])\b(می|به|با|خود|ایم|اید|اند)\s+(شود|شود\.|کنند|کند|کنیم|کنی|شوم|شویم|شوید|شوند)", l):
            say("L%d HALFSPACE? %r :: %s" % (i, m.group(0), l[:100]))
        for m in re.finditer(r"\b(نمی|بهتر|کمتر|بیشتر|آماده|اجتماع|فرهنگ|برنامه|ارائه|آموزش|پرورش|سازمان|نتیجه|ویژه|منطق|حلقه|برنامه)\s+(است|نیست|بود|شده|قابل|لازم|ممکن)\b", l):
            pass

    # 7) markdown tables: column count consistency per block
    i = 0
    while i < len(lines):
        if lines[i].strip().startswith("|"):
            j = i
            block = []
            while j < len(lines) and lines[j].strip().startswith("|"):
                block.append((j + 1, lines[j])); j += 1
            counts = collections.Counter(len(l.split("|")) - 2 for _, l in block)
            if len(counts) > 1:
                say("TABLE L%d-%d inconsistent columns %s" % (i + 1, j, dict(counts)))
                for ln, l in block:
                    c = len(l.split("|")) - 2
                    if c != counts.most_common(1)[0][0]:
                        say("   L%d cols=%d :: %s" % (ln, c, l[:100]))
            # separator row sanity
            if len(block) > 1 and not re.match(r"^\|[\s:\-\|]+\|$", block[1][1].strip()):
                say("TABLE L%d missing separator row :: %s" % (block[1][0], block[1][1][:60]))
            i = j
        else:
            i += 1

    # 8) heading numbering sequence + duplicates
    heads = [(i, l) for i, l in enumerate(lines, 1) if re.match(r"^#{1,3}\s", l)]
    say("-- headings: %d" % len(heads))
    seen = set()
    for i, l in heads:
        key = norm(l)
        if key in seen:
            say("L%d DUPLICATE-HEADING :: %s" % (i, l[:80]))
        seen.add(key)
        m = re.match(r"^##\s*([0-9\u0660-\u0669\u06f0-\u06f9]+)", l)
        if m:
            say("   L%d num=%s :: %s" % (i, m.group(1), l[:60]))

    # 9) leftover markers / placeholders
    for i, l in enumerate(lines, 1):
        for pat, tag in [(r"<!--MORE-->", "MORE"), (r"\bTODO\b|FIXME|XXX", "TODO"), (r"\.\.\.\.", "dots"),
                         (r"\bnull\b|\bundefined\b", "code-word"), (r"\{\{|\}\}", "template"),
                         (r"بخاست|پیشهادهای|پیشنهادها‌ی|داشته‌باش|می‌باشدد", "bad-word")]:
            if re.search(pat, l):
                say("L%d MARKER[%s] :: %s" % (i, tag, l[:110]))
    say()

# ---------- quote verification against PDF ----------
say("=" * 70)
say("QUOTE CHECK (each «...» >= 10 chars, searched in PDF, page compared with cited 'ص N')")
say("=" * 70)
fa_nums = {"۰": 0, "۱": 1, "۲": 2, "۳": 3, "۴": 4, "۵": 5, "۶": 6, "۷": 7, "۸": 8, "۹": 9,
           "٠": 0, "١": 1, "٢": 2, "٣": 3, "٤": 4, "٥": 5, "٦": 6, "٧": 7, "٨": 8, "٩": 9}

for f in [DOCS / "LESSON_PLAN_REFERENCE.md", DOCS / "LESSON_PLAN_BOOK_AUDIT.md"]:
    text = f.read_text(encoding="utf-8")
    lines = text.split("\n")
    miss = ok = 0
    say("--- %s ---" % f.name)
    for i, l in enumerate(lines, 1):
        cites = [int("".join(str(fa_nums[c]) for c in m if c in fa_nums))
                 for m in re.findall(r"ص\s*([۰-۹٠-۹]+)", l) if any(c in fa_nums for c in m)]
        for q in re.findall(r"\u00ab(.{8,}?)\u00bb", l):
            nq = norm(q)
            if len(nq) < 10:
                continue
            hits = [p for p in sorted(pg) if nq in pg[p]]
            if hits:
                ok += 1
                if cites and not any(c in hits for c in cites):
                    say("PAGE-MISMATCH L%d cited=%s found=%s :: %s" % (i, cites, hits, q[:70]))
            else:
                miss += 1
                # try head/tail fragments to locate near-match
                frag = nq[:14]
                cand = [p for p in sorted(pg) if frag in pg[p]]
                say("NOT-FOUND L%d (frag14 pages=%s) :: %s" % (i, cand, q[:80]))
    say("quotes: found=%d not-found=%d" % (ok, miss))
    say()

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("\n".join(report), encoding="utf-8")
print("report lines:", len(report), "->", OUT)
