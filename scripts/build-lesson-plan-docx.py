# -*- coding: utf-8 -*-
"""تبدیل سند جامع طرح درس‌نویسی (Markdown) به فایل Word با راست‌به‌چپ واقعی.

   ورودی  : docs/lesson-plan/LESSON_PLAN_MASTER.md  (تولیدشدۀ build-lesson-plan-master.py)
   خروجی  : docs/lesson-plan/LESSON_PLAN_MASTER-v<version>.docx
   اجرا   : python scripts/build-lesson-plan-docx.py
   لازم   : python-docx  (pip install python-docx)

   اصل کاری: هیچ متنی در این اسکریپت نوشته نمی‌شود؛ سند Markdown بلوک‌به‌بلوک
   به OOXML نگاشت می‌شود (عنوان‌ها، جدول‌ها، فهرست‌ها، نقل‌قول بلوکی، برچسب‌های رنگی).
"""
from __future__ import annotations

import datetime
import pathlib
import re
import sys

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs" / "lesson-plan"
SRC = DOCS / "LESSON_PLAN_MASTER.md"

FA = "۰۱۲۳۴۵۶۷۸۹"
BODY_FONT = "Tahoma"
CODE_FONT = "Consolas"
TAG_COLOR = {"کتاب": "1F4E79", "نقشه": "7030A0", "سامانه": "1F6F3F", "خلاء": "B00000"}
WARN: list[str] = []

# ---------- OOXML: درج مرتب فرزندان (نطقۀ واژگان‌نامهٔ ECMA-376) ----------
PPR = ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr",
       "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap",
       "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd",
       "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc",
       "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr",
       "sectPr", "pPrChange"]
RPR = ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline",
       "shadow", "emboss", "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing",
       "w", "kern", "position", "sz", "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText",
       "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath", "rPrChange"]
TBLPR = ["tblStyle", "tblpPr", "tblOverlap", "bidiVisual", "tblStyleRowBandSize", "tblStyleColBandSize",
         "tblW", "jc", "tblCellSpacing", "tblInd", "tblBorders", "shd", "tblLayout", "tblCellMar",
         "tblLook", "tblCaption", "tblDescription", "tblPrChange"]
TCPR = ["cnfStyle", "tcW", "gridSpan", "hMerge", "vMerge", "tcBorders", "shd", "noWrap", "tcMar",
        "textDirection", "tcFitText", "vAlign", "hideMark"]


def put(parent, order, name, **attrs):
    """عنصر new <w:name/> را در جای مرتبِ parent می‌گذارد (تکراری را بازمی‌گرداند)."""
    for ch in parent:
        if ch.tag == qn("w:" + name):
            for k, v in attrs.items():
                ch.set(qn("w:" + k), v)
            return ch
    el = OxmlElement("w:" + name)
    for k, v in attrs.items():
        el.set(qn("w:" + k), v)
    idx = order.index(name) if name in order else len(order)
    for ch in parent:
        tag = ch.tag.split("}")[-1]
        if tag in order and order.index(tag) > idx:
            ch.addprevious(el)
            return el
    parent.append(el)
    return el


def rtl_paragraph(par, indent_cm=None, hanging=False):
    """جهت راست‌به‌چپ برای پاراگراف (w:bidi) + تورفتگی فیزیکی راست."""
    put(par._p.get_or_add_pPr(), PPR, "bidi", val="1")
    if indent_cm:
        ind = par._p.get_or_add_pPr().find(qn("w:ind"))
        if ind is None:
            ind = put(par._p.get_or_add_pPr(), PPR, "ind")
        ind.set(qn("w:right"), str(int(indent_cm * 567)))
        if hanging:
            ind.set(qn("w:hanging"), str(int(indent_cm * 567)))


def rtl_paragraph_style(style):
    put(style.element.get_or_add_pPr(), PPR, "bidi", val="1")


def rtl_run_style(style):
    put(style.element.get_or_add_rPr(), RPR, "rtl")


def set_fonts(style, name, size=None, bold=None, color=None):
    f = style.font
    f.name = name
    if size:
        f.size = Pt(size)
    if bold is not None:
        f.bold = bold
    if color:
        f.color.rgb = RGBColor.from_string(color)
    rpr = style.element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = put(rpr, RPR, "rFonts")
    for a in ("ascii", "hAnsi", "cs", "eastAsia"):
        rf.set(qn("w:" + a), name)
    if size:
        put(rpr, RPR, "szCs", val=str(int(size * 2)))
    if bold:
        put(rpr, RPR, "bCs")


def run_rtl(run, name=None, size=None, mono=False, color=None, bold=None, italic=None, ltr=False):
    rpr = run._r.get_or_add_rPr()
    font = CODE_FONT if mono else (name or BODY_FONT)
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = put(rpr, RPR, "rFonts")
    for a in ("ascii", "hAnsi"):
        rf.set(qn("w:" + a), font)
    # cs = قلم نوشتار پیچیده؛ برای ران مونواسپیس باید فارسی‌پسند بماند
    # (وگرنه واژۀ داخل `کد` در Consolas چاپ نمی‌شود و Word به Times New Roman می‌افتد)
    rf.set(qn("w:cs"), BODY_FONT)
    if not ltr:
        put(rpr, RPR, "rtl")
    if size:
        put(rpr, RPR, "sz", val=str(int(size * 2)))
        put(rpr, RPR, "szCs", val=str(int(size * 2)))
    if bold:
        put(rpr, RPR, "b")
        put(rpr, RPR, "bCs")
    if italic:
        put(rpr, RPR, "iCs")
    if color:
        put(rpr, RPR, "color", val=color)


def shade(el_parent, order, fill):
    put(el_parent, order, "shd", val="clear", color="auto", fill=fill)


# ---------------- bidi ایمن ----------------
# ران لاتین/عددی نباید w:rtl بگیرد (وگرنه «v1.0.0» و مسیرها وارونه چاپ می‌شوند).
# هر قطعهٔ لاتین داخل LRM پیچیده می‌شود تا در پاراگراف RTL مرتب بماند.
LAT = re.compile(r"[0-9A-Za-z][0-9A-Za-z_./:\\+\-]*|[0-9][0-9.:,\- ]*[0-9]")
LRM = "\u200e"


def emit(par, text, **fmt):
    pos = 0
    for m in LAT.finditer(text):
        if m.start() > pos:
            _run(par, text[pos:m.start()], ltr=False, **fmt)
        _run(par, LRM + m.group(0) + LRM, ltr=True, **fmt)
        pos = m.end()
    if pos < len(text) or not text:
        _run(par, text[pos:], ltr=False, **fmt)


def _run(par, txt, ltr=False, **fmt):
    if not txt:
        return
    r = par.add_run(txt)
    run_rtl(r, ltr=ltr, **fmt)


def fa_num(text):
    return "".join(FA[int(c)] if c.isdigit() else c for c in str(text))


def version_of(md: str) -> str:
    m = re.search(r"نسخۀ سند \| \*\*([\d٠-٩۰-۹\.٫]+)\*\*", md)
    return m.group(1) if m else "نامشخص"


# ---------------- inline: **bold**  *italic*  `code`  [کتاب …] ----------------
INLINE = re.compile(r"(`[^`]+`)|(\*\*.+?\*\*)|(\*[^*\n]+?\*)|(\[[^\]\n]+\]\([^)]*\))")
TAGRE = re.compile(r"^\[(کتاب|نقشه|سامانه|خلاء)([^\]]*)\]$")


def _text(par, txt, bold=False, italic=False, mono=False, size=None, color=None):
    """متن ساده؛ برچسب‌های منبع درون آن به‌صورت رنگی جدا می‌شوند."""
    for piece in re.split(r"(\[(?:کتاب|نقشه|سامانه|خلاء)[^\]]*\])", txt):
        if not piece:
            continue
        m = TAGRE.match(piece)
        if m:
            emit(par, piece, bold=True, size=size, color=TAG_COLOR.get(m.group(1)))
        else:
            emit(par, piece, bold=bold, italic=italic, mono=mono, size=size, color=color)


def add_inline(par, line, size=None, bold=False, italic=False, color=None):
    pos = 0
    for m in INLINE.finditer(line):
        if m.start() > pos:
            _text(par, line[pos:m.start()], bold=bold, italic=italic, size=size, color=color)
        tok = m.group(0)
        if tok.startswith("`"):
            emit(par, tok.strip("`"), size=size, mono=True, color="8A1C1C")
        elif tok.startswith("**"):
            _text(par, tok[2:-2], bold=True, italic=italic, size=size, color=color)
        elif tok.startswith("*"):
            _text(par, tok[1:-1], bold=bold, italic=True, size=size, color=color)
        else:  # [متن](پیوند) → فقط متن
            _text(par, re.match(r"\[([^\]]+)\]", tok).group(1), bold=bold, italic=italic,
                  size=size, color="0563C1")
        pos = m.end()
    if pos < len(line):
        _text(par, line[pos:], bold=bold, italic=italic, size=size, color=color)


CLEAN = [(r"\\\|", "|"), (r"\\_", "_"), (r"\u00a0", " ")]


def clean(line: str) -> str:
    for pat, rep in CLEAN:
        line = re.sub(pat, rep, line)
    return line.strip()


# ---------------- block parser ----------------
def parse_blocks(md: str):
    """فهرست بلوک‌ها: (kind, payload)"""
    lines = md.split("\n")
    out, i = [], 0
    while i < len(lines):
        raw = lines[i]
        s = raw.strip()
        if not s:
            i += 1
            continue
        if s.startswith("```"):
            j, buf = i + 1, []
            while j < len(lines) and not lines[j].strip().startswith("```"):
                buf.append(lines[j]); j += 1
            out.append(("code", buf)); i = j + 1; continue
        if re.match(r"^#{1,6} ", s):
            lvl = len(s) - len(s.lstrip("#"))
            out.append(("h", (lvl, clean(s.lstrip("#"))))); i += 1; continue
        if s in ("---", "***", "___"):
            out.append(("hr", None)); i += 1; continue
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(clean(lines[i])); i += 1
            out.append(("table", rows)); continue
        if s.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(clean(lines[i].strip().lstrip(">").strip())); i += 1
            out.append(("quote", [b for b in buf if b])); continue
        if re.match(r"^[-*•]\s+", s):
            items = []
            while i < len(lines):
                t = lines[i].strip()
                if not re.match(r"^[-*•]\s+", t):
                    if t and re.match(r"^\s{2,}\S", lines[i]) and items:   # ادامهٔ قلم قبلی
                        items[-1] = items[-1] + " " + clean(t); i += 1; continue
                    break
                indent = len(lines[i]) - len(lines[i].lstrip())
                items.append((min(indent // 2, 2), clean(re.sub(r"^[-*•]\s+", "", t)))); i += 1
            out.append(("ul", items)); continue
        m = re.match(r"^(\d{1,3})[\.\)]\s+(.*)$", s)
        if m:
            items = []
            while i < len(lines):
                t = clean(lines[i])
                mm = re.match(r"^(\d{1,3})[\.\)]\s+(.*)$", t)
                if not mm:
                    if t and items and not t.startswith(("#", "|", ">", "-")):
                        items[-1] = (items[-1][0], items[-1][1] + " " + t); i += 1; continue
                    break
                items.append((fa_num(mm.group(1)), mm.group(2))); i += 1
            out.append(("ol", items)); continue
        out.append(("p", clean(s))); i += 1
    return out


# ---------------- ساخت سند Word ----------------
def setup(doc):
    st = doc.styles
    rtl_paragraph_style(st["Normal"]); rtl_run_style(st["Normal"])
    set_fonts(st["Normal"], BODY_FONT, 11, color="1A1A1A")
    st["Normal"].paragraph_format.space_after = Pt(5)
    st["Normal"].paragraph_format.line_spacing = 1.18

    heads = {"Heading 1": (19, "0F3D5C"), "Heading 2": (15, "14507B"), "Heading 3": (12.5, "1F4E79"),
             "Heading 4": (11.5, "2E6DA4"), "Heading 5": (11, "44546A")}
    for nm, (sz, col) in heads.items():
        s = st[nm]
        rtl_paragraph_style(s); rtl_run_style(s)
        set_fonts(s, BODY_FONT, sz, bold=True, color=col)
        s.paragraph_format.space_before = Pt(12 if nm.endswith("1") else 8)
        s.paragraph_format.space_after = Pt(5)
        s.paragraph_format.keep_with_next = True

    sec = doc.sections[0]
    sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
    sec.top_margin = sec.bottom_margin = Cm(2.0)
    sec.right_margin = sec.left_margin = Cm(2.0)
    return sec


def para(doc, style=None, indent=None, hanging=False, rtl=True):
    p = doc.add_paragraph(style=style)
    if rtl:
        rtl_paragraph(p, indent_cm=indent, hanging=hanging)
    elif indent:
        p.paragraph_format.left_indent = Cm(indent)
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    return p


def hrule(doc):
    p = para(doc)
    pbdr = put(p._p.get_or_add_pPr(), PPR, "pBdr")
    put(pbdr, ["top", "left", "bottom", "right", "between", "bar"], "bottom",
        val="single", sz="6", space="1", color="BFBFBF")
    p.paragraph_format.space_after = Pt(8)
    return p


def quote(doc, lines):
    p = para(doc, indent=0.5)
    pPr = p._p.get_or_add_pPr()
    pbdr = put(pPr, PPR, "pBdr")
    put(pbdr, ["top", "left", "bottom", "right", "between", "bar"], "right",
        val="single", sz="18", space="8", color="1F4E79")
    shade(pPr, PPR, "F2F6FA")
    p.paragraph_format.space_after = Pt(6)
    for n, ln in enumerate(lines):
        if n:
            p.add_run().add_break()
        add_inline(p, ln, size=10, color="1F3B57")
    return p


def code_block(doc, lines):
    for ln in lines:
        p = para(doc, indent=0.4, rtl=False)
        shade(p._p.get_or_add_pPr(), PPR, "F5F5F5")
        r = p.add_run((ln or " ").strip())
        run_rtl(r, size=9, mono=True, ltr=True, color="333333")
        p.paragraph_format.space_after = Pt(0)


def table(doc, rows):
    """جدول Markdown → جدول Word با bidiVisual (سرستون راست، ستون اول راست)."""
    body = [r for r in rows if not re.match(r"^\|[\s:\-|]+\|$", r.strip())]
    if not body:
        return
    grid = [[c.strip() for c in r.strip().strip("|").split("|")] for r in body]
    ncol = max(len(r) for r in grid)
    for r in grid:
        while len(r) < ncol:
            r.append("")

    def est(txt):  # تخمین عرض: فارسی پرظرفیت‌تر، لاتین/کد کم‌ظرفیت‌تر
        t = re.sub(r"\[[^\]]*\]", "", txt)
        fa = len(re.findall(r"[\u0600-\u06FF]", t))
        other = len(t) - fa
        return fa * 1.0 + other * 0.52

    lens = [max(est(r[c]) for r in grid) for c in range(ncol)]
    lens = [max(l, 2.2) for l in lens]
    scale = 17.0 / sum(lens)
    widths = [max(1.15, l * scale) for l in lens]
    widths = [w * 17.0 / sum(widths) for w in widths]
    size = 9.5 if ncol <= 4 else (9.0 if ncol <= 6 else 8.5)

    t = doc.add_table(rows=len(grid), cols=ncol)
    t.style = doc.styles["Table Grid"]
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    put(t._tbl.tblPr, TBLPR, "bidiVisual")
    put(t._tbl.tblPr, TBLPR, "tblW", w="5000", type="pct")
    put(t._tbl.tblPr, TBLPR, "tblLayout", type="fixed")
    mar = put(t._tbl.tblPr, TBLPR, "tblCellMar")
    for side in ("top", "left", "bottom", "right"):
        put(mar, ["top", "left", "bottom", "right"], side,
            w="28" if side in ("top", "bottom") else "74", type="dxa")

    trOrder = ["cnfStyle", "divId", "gridBefore", "gridAfter", "wBefore", "wAfter", "cantSplit",
               "trHeight", "tblHeader", "tblCellSpacing", "jc", "hidden"]
    for ri, row in enumerate(grid):
        trPr = t.rows[ri]._tr.get_or_add_trPr()
        put(trPr, trOrder, "cantSplit")
        if ri == 0:
            put(trPr, trOrder, "tblHeader")
        for ci, txt in enumerate(row):
            cell = t.cell(ri, ci)
            tcpr = cell._tc.get_or_add_tcPr()
            put(tcpr, TCPR, "tcW", w=str(int(widths[ci] * 567)), type="dxa")
            put(tcpr, TCPR, "vAlign", val="top")
            if ri == 0:
                shade(tcpr, TCPR, "1F4E79")
            elif ri % 2 == 0:
                shade(tcpr, TCPR, "F4F7FB")
            p = cell.paragraphs[0]
            rtl_paragraph(p)
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.04
            if ri == 0:
                add_inline(p, txt or " ", size=size, bold=True, color="FFFFFF")
            else:
                add_inline(p, txt, size=size)
    para(doc)


def page_break(doc):
    p = para(doc)
    p.add_run().add_break(WD_BREAK.PAGE)
    return p


def render(doc, blocks, ver):
    n_h = n_t = n_p = 0
    for kind, payload in blocks:
        if kind == "h":
            lvl, text = payload
            text = clean(text)
            if lvl == 2 and re.match(r"^(مجموعۀ|پیوست)", text):
                page_break(doc)
            h = doc.add_heading(level=min(lvl, 5))
            rtl_paragraph(h)
            add_inline(h, text, size={1: 19, 2: 15, 3: 12.5, 4: 11.5, 5: 11}.get(min(lvl, 5), 11))
            n_h += 1
        elif kind == "p":
            add_inline(para(doc), payload); n_p += 1
        elif kind == "ul":
            for lvl, text in payload:
                p = para(doc, indent=0.55 + 0.55 * lvl, hanging=True)
                r = p.add_run("•" if lvl == 0 else ("◦" if lvl == 1 else "▪"))
                run_rtl(r, size=11, bold=True, color="1F4E79" if lvl == 0 else "7F7F7F")
                p.add_run("  ")
                add_inline(p, text); n_p += 1
        elif kind == "ol":
            for num, text in payload:
                p = para(doc, indent=0.85, hanging=True)
                r = p.add_run(num + ")")
                run_rtl(r, size=11, bold=True, color="1F4E79")
                p.add_run("  ")
                add_inline(p, text); n_p += 1
        elif kind == "quote":
            quote(doc, payload); n_p += 1
        elif kind == "table":
            table(doc, payload); n_t += 1
        elif kind == "code":
            code_block(doc, payload)
        elif kind == "hr":
            hrule(doc)
    return n_h, n_t, n_p


def field(par, instr, size=8.5):
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), instr + " \\* MERGEFORMAT")
    fld.set(qn("w:dirty"), "1")  # Word هنگام بازکردن شمارۀ صفحه را دوباره حساب کند
    r = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    rFonts = {"w:ascii": BODY_FONT, "w:hAnsi": BODY_FONT, "w:cs": BODY_FONT}
    for name, attrs in (("rFonts", rFonts), ("sz", {"val": str(int(size * 2))}),
                        ("szCs", {"val": str(int(size * 2))}), ("color", {"val": "7F7F7F"})):
        el = OxmlElement("w:" + name)
        for k, v in attrs.items():
            el.set(qn(k) if ":" in k else qn("w:" + k), v)
        rPr.append(el)
    r.append(rPr)
    t = OxmlElement("w:t"); t.text = "1"; r.append(t)
    fld.append(r)
    par._p.append(fld)


def footer(sec, ver):
    p = sec.footer.paragraphs[0]
    rtl_paragraph(p)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    emit(p, "سند جامع طرح درس‌نویسی — مورابی · نسخۀ %s · MOR-LP-MASTER · صفحۀ " % ver,
         size=8.5, color="7F7F7F")
    field(p, "PAGE")
    r2 = p.add_run("  از  ")
    run_rtl(r2, size=8.5, color="7F7F7F")
    field(p, "NUMPAGES")


def header(sec, ver):
    p = sec.header.paragraphs[0]
    rtl_paragraph(p)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    emit(p, "تولیدشدنی — ویرایش فقط در سند مادر · " + ver, size=8.5, color="A6A6A6")
    pbdr = put(p._p.get_or_add_pPr(), PPR, "pBdr")
    put(pbdr, ["top", "left", "bottom", "right", "between", "bar"], "bottom",
        val="single", sz="4", space="2", color="D9D9D9")


def main():
    md = SRC.read_text(encoding="utf-8")
    ver = version_of(md)
    fa2en = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
    ver_ascii = ver.replace("٫", ".").translate(fa2en)
    doc = Document()
    sec = setup(doc)
    nh, nt, npg = render(doc, parse_blocks(md), ver_ascii)
    footer(sec, ver)
    header(sec, ver)

    cp = doc.core_properties
    cp.title = "سند جامع طرح درس‌نویسی — مورابی"
    cp.subject = "نسخۀ %s · MOR-LP-MASTER" % ver
    cp.author = "مورابی — مستندات طرح درس"
    cp.category = "docs/lesson-plan"
    cp.keywords = "طرح درس; مورابی; %s" % ver
    cp.comments = ("تولیدشدنی از LESSON_PLAN_MASTER.md با "
                   "python scripts/build-lesson-plan-docx.py — ویرایش دستی در Word نکنید")
    cp.created = cp.modified = datetime.datetime.now()

    out = DOCS / ("LESSON_PLAN_MASTER-v%s.docx" % ver_ascii)
    doc.save(out)
    print("written:", out)
    print("  %d heading · %d table · %d paragraph · %s bytes" % (nh, nt, npg, out.stat().st_size))
    return 0


if __name__ == "__main__":
    sys.exit(main())
