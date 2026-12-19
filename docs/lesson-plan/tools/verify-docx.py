# -*- coding: utf-8 -*-
"""راستی‌آزمایی فایل Word: (۱) متن کامل؟ (۲) OOXML درست؟ (۳) bidi ایمن؟

اجرا: python docs/lesson-plan/tools/verify-docx.py [مسیر-docx]
"""
import pathlib
import re
import sys
import zipfile
from xml.dom import minidom

from docx import Document
from docx.oxml.ns import qn

D = pathlib.Path(__file__).resolve().parents[3] / "docs" / "lesson-plan"
MD = D / "LESSON_PLAN_MASTER.md"
# همیشۀ جدیدترین نسخۀ Word کنار سند مادر (یا اولین آرگومان = مسیر docx)
DX = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else max(D.glob("LESSON_PLAN_MASTER-v*.docx"))
FA = "۰۱۲۳۴۵۶۷۸۹"


def strip_inline(s: str) -> str:
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"(?<!\*)\*([^*\n]+?)\*(?!\*)", r"\1", s)
    return s.replace("`", "").replace("\\|", "|")


def norm(s: str) -> str:
    for ch in "\u200e\u200f":          # نگهبان bidi — عرض ندارد، باید حذف شود
        s = s.replace(ch, "")
    for ch in "\u200c\u200d\u00a0":
        s = s.replace(ch, " ")
    return re.sub(r"\s+", " ", s).strip()


doc = Document(str(DX))
paras = list(doc.paragraphs) + [q for t in doc.tables for r in t.rows for c in r.cells for q in c.paragraphs]
for s in doc.sections:
    paras += list(s.header.paragraphs) + list(s.footer.paragraphs)
hay = " || ".join(x for x in (norm(strip_inline(p.text)) for p in paras) if x)

missing = []
checked = 0
for i, raw in enumerate(MD.read_text(encoding="utf-8").split("\n"), 1):
    s = raw.strip()
    if not s or s in ("---", "***") or re.match(r"^(`{3,}|~{3,})", s):   # جداکنندۀ بلوک کد (با یا بدون زبان) در Word چاپ نمی‌شود
        continue
    s = re.sub(r"^#{1,6} ", "", s)
    s = re.sub(r"^> ?", "", s)
    s = re.sub(r"^[-*•]\s+", "", s)
    m = re.match(r"^(\d{1,3})[.)]\s+", s)
    if m:
        s = "".join(FA[int(c)] if c.isdigit() else c for c in m.group(1)) + ") " + s[m.end():]
    cells = [c.strip() for c in s.strip("|").split("|")] if s.startswith("|") else [s]
    if all(re.match(r"^[\s:-]+$", c) for c in cells):
        continue
    for c in cells:
        want = norm(strip_inline(c))
        if len(want) < 3:
            continue
        checked += 1
        if want not in hay:
            missing.append((i, want[:100]))
print("paras:", len(doc.paragraphs), " tables:", len(doc.tables))
print("probes:", checked, " MISSING:", len(missing))
for m in missing[:20]:
    print("   L%-4d %s" % m)

z = zipfile.ZipFile(str(DX))
xml = z.read("word/document.xml").decode("utf-8")
minidom.parseString(xml)
minidom.parseString(z.read("word/styles.xml").decode("utf-8"))
hf = "".join(z.read(n).decode("utf-8") for n in z.namelist()
             if re.search(r"word/(header|footer)\d*\.xml$", n))
print("zip ok:", z.testzip() is None, " parts:", len(z.namelist()), " document.xml:", len(xml), "B")
print("  bidi:", xml.count("<w:bidi "), " rtl:", xml.count("<w:rtl"),
      " tblHeader:", xml.count("<w:tblHeader"), " bidiVisual:", xml.count("bidiVisual"),
      " breaks:", xml.count('w:type="page"'))
print("  footer fields:", hf.count('instr="PAGE'), hf.count('instr="NUMPAGES'))

# bidi: هیچ رانِ لاتین/عددی خالص نباید «راست‌به‌چپ» باشد (w:rtl val=1)
WRTL = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def is_rtl(el):
    """w:rtl / w:bidi فقط وقتی «روشن» است که مقدارش صریحاً 0 نباشد."""
    if el is None:
        return False
    return (el.get(WRTL + "val") or "1") not in ("0", "false")


bad = []
for p in paras:
    for r in p.runs:
        rpr = r._r.find(qn("w:rPr"))
        rtl = rpr is not None and is_rtl(rpr.find(qn("w:rtl")))
        t = r.text.strip()
        if rtl and t and re.search(r"[A-Za-z0-9]", t) and not re.search(r"[\u0600-\u06FF]", t):
            bad.append(t[:30])
print("  UNSAFE latin runs with w:rtl:", len(bad), bad[:6])

# فهرست مطالب: یک فیلد واقعی TOC + شمارۀ صفحۀ پرشده (نه «…»)
toc_instr = xml.count('TOC \\o "1-4"')
dots = xml.count('w:leader="dot"')
blank_pg = sum(1 for p in paras if p.text.strip().endswith("…")
               and re.search(r"\t", p.text))


def tabs_of(p):
    pPr = p._p.find(qn("w:pPr"))
    return pPr is not None and pPr.find(qn("w:tabs")) is not None


toc_paged = sum(1 for p in paras
                if tabs_of(p) and re.search("[۰-۹]{1,3}$", p.text.strip()))
print("  TOC field:", toc_instr, " dot-leader tabs:", dots,
      " toc entries without page:", blank_pg, " with page:", toc_paged)

# جهت پاراگراف‌های سایه‌دار باید با «نخستین نویسۀ قوی» بخواند (کد → چپ‌به‌راست)
STRONG = re.compile(r"[A-Za-z\u0600-\u06FF]")
wrong_dir = []
for p in paras:
    t = p.text.strip().replace("\u200e", "").replace("\u200f", "")
    pPr = p._p.find(qn("w:pPr"))
    if not t or pPr is None or pPr.find(qn("w:shd")) is None:
        continue
    hit = STRONG.search(t)
    if hit and is_rtl(pPr.find(qn("w:bidi"))) != (ord(hit.group(0)) >= 0x0600):
        wrong_dir.append(t[:28])
print("  shaded paragraphs with wrong direction:", len(wrong_dir), wrong_dir[:4])
nolrm = sum(1 for p in paras for r in p.runs
            if re.search(r"[A-Za-z]{3}", r.text) and "\u200e" not in r.text and "Consolas" not in
            (r.font.name or ""))
print("  latin runs without LRM guard:", nolrm)

# استایل‌های فهرست: toc 1..4 + Hyperlink باید در styles.xml تعریف شده باشند (وگرنه
# Word هنگام F9 آن‌ها را از الگوی انگلیسیِ خودش می‌سازد) و قلم/جهت درست داشته باشند.
STX = z.read("word/styles.xml").decode("utf-8")


def style_block(sid):
    m = re.search(r'<w:style [^>]*w:styleId="%s">.*?</w:style>' % sid, STX, re.S)
    return m.group(0) if m else None


style_problems = []
for sid in ("TOC1", "TOC2", "TOC3", "TOC4", "Hyperlink"):
    b = style_block(sid)
    if b is None:
        style_problems.append(sid + ": نیست")
        continue
    if 'w:cs="Tahoma"' not in b:
        style_problems.append(sid + ": w:cs")
    if "<w:rtl" not in b:
        style_problems.append(sid + ": w:rtl")
    if sid != "Hyperlink":
        if "<w:bidi" not in b:
            style_problems.append(sid + ": w:bidi")
        if 'w:leader="dot"' not in b:
            style_problems.append(sid + ": نقطه‌چین")
for sid in ("Normal", "Heading1", "Heading2", "Heading3", "Heading4", "TOCHeading",
            "Footer", "Header"):
    b = style_block(sid)
    if b is None:
        # سه استایلِ قالب_optionalاند؛ نبودشان خطا نیست (سند با فرمت دستی می‌نویسدشان)
        if sid not in ("TOCHeading", "Footer", "Header"):
            style_problems.append(sid + ": نبود استایل")
        continue
    if 'w:cs="Tahoma"' not in b:
        style_problems.append(sid + ": w:cs")
    if re.search(r'<w:spacing w:val="[1-9]', b):
        style_problems.append(sid + ": فاصلۀ حروف!")
    if sid not in ("Hyperlink",) and "<w:rtl" not in b:
        style_problems.append(sid + ": w:rtl")

# قلم‌های فهرست باید به استایل toc N تکیه کنند (نه فرمت دستیِ تنها)
toc_styles_used = set(re.findall(r'<w:pStyle w:val="(TOC\d)"', xml))
print("  styles toc1..4 used in body:", len(toc_styles_used), " problems:", len(style_problems),
      style_problems[:6])
hard = (len(missing) or z.testzip() is not None or bad or nolrm or not hf.count('instr="PAGE')
        or toc_instr < 1 or blank_pg or wrong_dir or toc_paged < dots or style_problems
        or len(toc_styles_used) < 4)
print("\nRESULT:", "OK — سخت‌گیرانه قبول" if not hard else "FAIL")
raise SystemExit(0 if not hard else 1)
