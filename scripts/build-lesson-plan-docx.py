# -*- coding: utf-8 -*-
"""تبدیل سند جامع طرح درس‌نویسی (Markdown) به فایل Word با راست‌به‌چپ واقعی.

   ورودی  : docs/lesson-plan/LESSON_PLAN_MASTER.md  (تولیدشدۀ build-lesson-plan-master.py)
   خروجی  : docs/lesson-plan/LESSON_PLAN_MASTER-v<version>.docx
   اجرا   : python scripts/build-lesson-plan-docx.py            (با شمارۀ ذخاره‌شدۀ pagemap.json)
            python scripts/build-lesson-plan-docx.py --pagemap  (دو-گذره: گذر ۱ با Word به PDF رندر
            می‌شود تا صفحۀ هر عنوان دست بیاید؛ گذر ۲ همان شماره‌ها را در قلم‌های فیلد TOC می‌نشاند.
            پیش‌نیاز: Microsoft Word + pymupdf؛ اگر نباشند فهرست بی‌شماره («…») می‌ماند
            و verify-docx.py همان را می‌گیرد.)
   لازم   : python-docx  (pip install python-docx)

   اصل کاری: هیچ متنی در این اسکریپت نوشته نمی‌شود؛ سند Markdown بلوک‌به‌بلوک
   به OOXML نگاشت می‌شود (عنوان‌ها، جدول‌ها، فهرست‌ها، نقل‌قول بلوکی، برچسب‌های رنگی).
"""
from __future__ import annotations

import datetime
import json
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
TMP = DOCS / "tools" / "_build"          # خروجی‌های موقت (gitignore شده)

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


def rtl_paragraph(par, indent_cm=None, hanging=False, on=True):
    """جهت پاراگراف: راست‌به‌چپ (w:bidi=1) یا چپ‌به‌راست (w:bidi=0).

    ⚠️ مقدار صریح لازم است: استایل Normal در این سند bidi=1 دارد، پس اگر اینجا
    چیزی نگذاریم، پاراگراف از استایل ارث می‌برد و «چپ‌به‌راست» نمی‌شود.
    """
    put(par._p.get_or_add_pPr(), PPR, "bidi", val="1" if on else "0")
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
    # جهت صریح روی هر ران: Normal دارای w:rtl است، پس ران لاتین/مونواسپیس هم
    # باید rtl=0 بگیرد؛ وگرنه مسیرها و دستورهای لاتین وارونه/به‌هم‌ریخته چاپ می‌شوند.
    put(rpr, RPR, "rtl", val="0" if ltr else "1")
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
# ---------- استایل‌هایی که Word برای «بازخوانی فیلدِ فهرست» مصرف می‌کند ----------
# اگر toc 1..4 و Hyperlink در styles.xml تعریف‌نشده باشند، Word (به‌ویژه ۲۰۱۳) هنگام
# بازکردن سند یا F9 آن‌ها را از الگوی پیش‌فرضِ خودش می‌سازد؛ در نسخۀ غیرRTLِ آن
# الگوها، فهرستِ بازتولیدشده از بقیۀ سند متفاوت (و در برخی نسخه‌ها جداچینه) می‌افتد.
# پس هر چهار سطح + قلم Hyperlink را صریحاً Tahoma/RTL و با نقطه‌چین تعریف می‌کنیم.
WNS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'

TOC_STYLE = (
    '<w:style {w} w:type="paragraph" w:styleId="TOC{lvl}">'
    '<w:name w:val="toc {lvl}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'
    '<w:uiPriority w:val="{ui}"/><w:unhideWhenUsed/>'
    '<w:pPr><w:bidi/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="{tw}"/></w:tabs>'
    '<w:spacing w:before="{before}" w:after="20" w:line="240" w:lineRule="auto"/>'
    '<w:ind w:right="{ind}" w:left="0"/></w:pPr>'
    '<w:rPr><w:rFonts w:ascii="{f}" w:hAnsi="{f}" w:eastAsia="{f}" w:cs="{f}"/>'
    '<w:color w:val="1A1A1A"/><w:szCs w:val="{sz}"/><w:rtl/></w:rPr></w:style>'
)

LINK_STYLE = (
    '<w:style {w} w:type="character" w:styleId="Hyperlink">'
    '<w:name w:val="Hyperlink"/><w:basedOn w:val="DefaultParagraphFont"/>'
    '<w:uiPriority w:val="99"/><w:unhideWhenUsed/>'
    '<w:rPr><w:rFonts w:ascii="{f}" w:hAnsi="{f}" w:eastAsia="{f}" w:cs="{f}"/>'
    '<w:color w:val="1F4E79"/><w:u w:val="none"/><w:rtl/></w:rPr></w:style>'
)


def _style_el(doc, sid):
    for s in doc.styles.element.findall(qn("w:style")):
        if s.get(qn("w:styleId")) == sid:
            return s
    return None


def _force_rtl_style(doc, sid, size):
    """روی استایلِ آمادهٔ قالب (Footer/Header/TOCHeading) قلم و جهت را صریح می‌نشاند."""
    el = _style_el(doc, sid)
    if el is None:
        return False
    rpr = el.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = put(rpr, RPR, "rFonts")
    for a in ("ascii", "hAnsi", "cs", "eastAsia"):
        rf.set(qn("w:" + a), BODY_FONT)
    cur = rpr.find(qn("w:sz"))
    sz = cur.get(qn("w:val")) if cur is not None else str(int(size * 2))
    put(rpr, RPR, "szCs", val=sz)
    put(rpr, RPR, "rtl")
    put(el.get_or_add_pPr(), PPR, "bidi", val="1")
    return True


def define_rtl_styles(doc, content_tw, toc_sizes):
    """افزودن toc 1..4 + Hyperlink (در صورت نبود) و RTL‌سازی استایل‌های موجود."""
    from docx.oxml import parse_xml

    have = {s.get(qn("w:styleId")) for s in doc.styles.element.findall(qn("w:style"))}
    made = []
    for lvl in (1, 2, 3, 4):
        sid = "TOC%d" % lvl
        if sid in have:
            continue
        doc.styles.element.append(parse_xml(TOC_STYLE.format(
            w=WNS, lvl=lvl, ui=38 + lvl, tw=content_tw,
            before=40 if lvl == 1 else 0, ind=227 * (lvl - 1),
            f=BODY_FONT, sz=int(toc_sizes[lvl] * 2))))
        made.append(sid)
    if "Hyperlink" not in have:
        doc.styles.element.append(parse_xml(LINK_STYLE.format(w=WNS, f=BODY_FONT)))
        made.append("Hyperlink")
    fixed = [s for s in ("TOCHeading", "Footer", "Header") if _force_rtl_style(doc, s, 11)]
    return made, fixed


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
    define_rtl_styles(doc, CONTENT_TW, TOC_SIZES)
    sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
    sec.top_margin = sec.bottom_margin = Cm(2.0)
    sec.right_margin = sec.left_margin = Cm(2.0)
    return sec


def para(doc, style=None, indent=None, hanging=False, rtl=True):
    p = doc.add_paragraph(style=style)
    if rtl:
        rtl_paragraph(p, indent_cm=indent, hanging=hanging)
    else:
        rtl_paragraph(p, on=False)                      # صریح: چپ‌به‌راست
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        if indent:
            p.paragraph_format.left_indent = Cm(indent)
            p.paragraph_format.first_line_indent = Cm(-indent) if hanging else None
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
    """بلوک کد: پاراگراف چپ‌به‌راست، مونواسپیس، پس‌زمینهٔ روشن (بدون w:rtl)."""
    for n, ln in enumerate(lines):
        p = para(doc, indent=0.4, rtl=False)
        shade(p._p.get_or_add_pPr(), PPR, "F5F5F5")
        put(p._p.get_or_add_pPr(), PPR, "keepLines")
        if n < len(lines) - 1:
            put(p._p.get_or_add_pPr(), PPR, "keepNext")
        r = p.add_run((ln or " ").rstrip() or " ")
        run_rtl(r, size=9, mono=True, ltr=True, color="333333")
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        p.paragraph_format.left_indent = Cm(0.35)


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


# ---------------- فهرست مطالب: TOC فیلدِ واقعی Word ----------------
# فهرست md یک لیست ۶۸ خطی از عنوان‌هاست؛ در Word همان اطلاعات به شکل «فیلد فهرست
# مطالب» (\o "1-4" + hyperlink) درمی‌آید: سطح‌بندی، نقطه‌چین و شمارۀ صفحۀ واقعی.
# شمارۀ صفحه‌ها از رندر خودِ Word گرفته می‌شود (دو-گذره) و در قلم‌های فیلد می‌نشیند؛
# فیلد عمداً «کثیف» (dirty) نیست تا Word هنگام بازکردن، نتیجۀ درستِ ما را دور نریزد.
# استایل‌های toc 1..4 و Hyperlink هم در styles.xml تعریف می‌شوند تا اگر کاربر دستی F9
# زد، فهرست با همان قلم/جهت/نقطه‌چین بازسازی شود.
CONTENT_TW = 9638
TOC_SIZES = {1: 11.0, 2: 10.5, 3: 10.0, 4: 9.5}
PAGEMAP = DOCS / "tools" / "_build" / "pagemap.json"


def plain(txt: str) -> str:
    """حذف نشانه‌های inline برای مقایسهٔ متن عنوان‌ها."""
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", txt)
    t = t.replace("**", "").replace("`", "")
    t = re.sub(r"\s+", " ", t.replace(LRM, "")).strip()
    return t.split(" ← ")[0].strip()


def heading_levels(blocks):
    """نگاشت «متن سادهٔ عنوان» → سطح (۱..۴) برای تشخیص تورفتگی قلم‌های فهرست."""
    out = {}
    for kind, payload in blocks:
        if kind == "h":
            lvl, text = payload
            out.setdefault(plain(clean(text)), min(lvl, 4))
    return out


def _fld(par, kind, dirty=False, instr=None):
    r = OxmlElement("w:r")
    if instr is not None:
        el = OxmlElement("w:instrText")
        el.set(qn("xml:space"), "preserve")
        el.text = instr
        r.append(el)
    else:
        el = OxmlElement("w:fldChar")
        el.set(qn("w:fldCharType"), kind)
        if dirty:
            el.set(qn("w:dirty"), "1")
        r.append(el)
    par._p.append(r)
    return r


def toc_block(doc, items, levels, pagemap):
    """لیست md → بدنهٔ فیلد TOC (نخستین/آخرین q‌لم داخل همان فیلد می‌نشینند)."""
    entries = []
    for _lvl_md, text in items:
        core = plain(text)
        if not core:
            continue
        lvl = levels.get(core, 2)
        entries.append((lvl, text, core))
    if not entries:
        return

    for n, (lvl, text, core) in enumerate(entries):
        p = doc.add_paragraph()
        rtl_paragraph(p)
        ppr = p._p.get_or_add_pPr()
        # استایل «toc N» (که در setup تعریف شده) + فرمت دستی هم‌ارز؛ این‌طور اگر کاربر
        # F9 بزند، Word همان ظاهر RTL/Tahoma/نقطه‌چین را بازتولید می‌کند.
        put(ppr, PPR, "pStyle", val="TOC%d" % min(lvl, 4))
        put(ppr, PPR, "tabs")
        put(ppr.find(qn("w:tabs")), ["tab"], "tab", val="right", leader="dot", pos=str(CONTENT_TW))
        ind = put(ppr, PPR, "ind", right=str(227 * (lvl - 1)))
        ind.set(qn("w:left"), "0")
        pf = p.paragraph_format
        pf.space_after = Pt(1)
        pf.space_before = Pt(3 if lvl == 1 else 0)
        pf.line_spacing = 1.0
        if n == 0:
            # ⚠️ عمداً بی‌dirty: با dirty=1، Word (مخصوصاً ۲۰۱۳) همین‌که سند باز می‌شود
            # کل فهرست را از الگوی درونیِ خودش می‌سازد و قلم‌های دست‌سازِ ما (با شمارۀ
            # فارسیِ به‌دست‌آمده از رندرِ خودِ Word در گذر ۱) دور ریخته می‌شود — در
            # بعضی نصب‌ها شماره‌ها لاتین یا نقطه‌چین/سطوبندی عوض می‌افتد.
            # شمارۀ صفحات واقعی است، پس نتیجهٔ فیلد دست‌نخورده می‌ماند و فقط با F9ِ
            # کاربر تازه می‌شود؛ و چون toc 1..4 و Hyperlink تعریف شده‌اند، F9 هم درست است.
            _fld(p, "begin")
            _fld(p, None, instr=' TOC \\o "1-4" \\h \\z \\u ')
            _fld(p, "separate")
        for piece in re.split(r"(\*\*.+?\*\*|`[^`]+`)", text):
            if not piece:
                continue
            if piece.startswith("**") and piece.endswith("**"):
                add_inline(p, piece, size=TOC_SIZES[lvl])
            elif piece.startswith("`"):
                emit(p, piece.strip("`"), size=8.5, mono=True, color="8A1C1C")
            else:
                add_inline(p, piece, size=TOC_SIZES[lvl], color="1A1A1A")
        pg = (pagemap or {}).get(core)
        tr = p.add_run("\t" + (fa_num(str(pg)) if pg else "…"))
        run_rtl(tr, size=TOC_SIZES[lvl], color="1F4E79" if pg else "999999")
        if n == len(entries) - 1:
            _fld(p, "end")


# ---------------- شمارۀ صفحات از رندر Word (دو-گذره) ----------------
# «حروف» تنها — سطرِ جداساز: \u060c و \u061b و \u061F و اعراب (\u064B+) بیرون می‌مانند
LETTERS = r"\u0621-\u064A\u0660-\u0669\u0671-\u06D3\u06F0-\u06F9"


def tokens(s: str):
    return {w for w in re.split(r"[^%s0-9A-Za-z]+" % LETTERS, plain(s)) if len(w) >= 3}


def charbag(s: str):
    """کیسۀ حروف (بی‌ترتیب) — برای مقاومت در برابر دِگرگونیِ استخراج PDF."""
    from collections import Counter
    t = plain(s)
    t = t.replace("ي", "ی").replace("ك", "ک").replace("\u0623", "\u0627")
    t = t.replace("\u0625", "\u0627").replace("\u0622", "\u0627").replace("\u0629", "ه")
    return Counter(re.sub(r"[^%s0-9A-Za-z]" % LETTERS, "", t).lower())


def heading_lines(pdf):
    """خط‌های تیترمانند (سایز ≥ ۱۱٫۴) به ترتیب خوانش.

    Word هر نگاشتِ فارسی را با نیم‌فاصله/نگهبان bidi به چند «خط» جدا در PDF
    می‌شکند؛ پس قطعه‌ها بر پایهٔ همان ارتفاع بصری (y) دوباره به یک خط کامل
    وصل می‌شوند، وگرنه تطبیق عنوان‌ها شکست می‌خورد.
    """
    import fitz
    rows = []
    d = fitz.open(pdf)
    for pno, pg in enumerate(d, 1):
        for blk in pg.get_text("dict")["blocks"]:
            for ln in blk.get("lines", []):
                spans = [s for s in ln["spans"] if s["text"].strip()]
                if not spans:
                    continue
                size = max(s["size"] for s in spans)
                if size < 11.4:
                    continue
                y = sum(s["bbox"][1] + s["bbox"][3] for s in spans) / (2 * len(spans))
                x = min(s["bbox"][0] for s in spans)
                rows.append([pno, round(y, 1), x, size,
                             "".join(s["text"] for s in spans), 1])
    d.close()
    rows.sort(key=lambda r: (r[0], r[1], r[2]))
    out = []
    for r in rows:
        # همان صفحۀ نزدیکِ هم‌ارتفاع → یک خط واحد
        if out and out[-1][0] == r[0] and abs(out[-1][1] - r[1]) <= 3.0:
            out[-1][4] += " " + r[4]
        else:
            out.append(r)
    return [(r[0], r[4]) for r in out]


def measure_pages(pdf, cores):
    """تطبیق ترتیبی عنوان‌های سند با خطوط تیترِ رندرشده (مقاوم به وارونگی bidi).

    گذر ۱: توکن‌ها (سریع و دقیق). گذر ۲: برای عنوان‌های نمانده، «دربرگیری حروف»
    فقط میان صفحۀ دو همسایۀ یافت‌شده — Word در رندرِ PDF برخی واژه‌ها را جابه‌جا
    استخراج می‌کند (خلاصه ← خالصه، کتاب ← ک تاب) که با کیسۀ حروف بی‌ترتیب بی‌اثر است.
    """
    lines = heading_lines(pdf)
    tagged = [(pno, txt, tokens(txt), charbag(txt)) for pno, txt in lines]
    hits, map_, li = {}, {}, 0
    for idx, core in enumerate(cores):
        ct = tokens(core)
        if not ct:
            continue
        need = 2 if len(ct) <= 3 else 3
        for k in range(li, len(tagged)):
            pno, _txt, ot, _bag = tagged[k]
            if not ot:
                continue
            if len(ct & ot) >= need and len(ct & ot) / len(ct) >= 0.6:
                hits[idx] = (k, pno)
                map_[core] = pno
                li = k + 1
                break

    for idx, core in enumerate(cores):
        if idx in hits:
            continue
        cb = charbag(core)
        if not cb:
            continue
        pages = [hits[q][1] for q in (idx - 1, idx + 1) if q in hits]
        lo = max(1, min(pages)) if pages else 1
        hi = max(pages) if pages else len(lines)
        best = None
        for k, (pno, _txt, _ot, lb) in enumerate(tagged):
            if not (lo <= pno <= hi):
                continue
            got = sum((cb & lb).values()) / sum(cb.values())
            if got >= 0.8 and (best is None or got > best[0] + 1e-9):
                best = (got, pno)
        if best:
            map_[core] = best[1]
    return map_


def render_pdf(docx_path, pdf_path):
    """تبدیل docx → PDF با Word (COM) تا شمارۀ صفحه‌ها واقعی باشد."""
    import subprocess
    ps = (
        '$w = New-Object -ComObject Word.Application; $w.Visible = $false; try {'
        ' $d = $w.Documents.Open("%s", $false, $true);'
        ' $d.ExportAsFixedFormat("%s", 17); $d.Close($false)'
        ' } finally { $w.Quit() }' % (str(docx_path).replace('"', '`"'),
                                      str(pdf_path).replace('"', '`"'))
    )
    r = subprocess.run(["powershell", "-NoProfile", "-Command", ps],
                       capture_output=True, text=True, timeout=420)
    if not pathlib.Path(pdf_path).exists():
        print("⚠️ رندر Word ناموفق (فهرست بدون شمارۀ صفحه ساخته می‌شود):",
              (r.stderr or "")[:220])
        return None
    return pdf_path


def render(doc, blocks, ver, pagemap=None):
    n_h = n_t = n_p = 0
    levels = heading_levels(blocks)
    i = 0
    while i < len(blocks):
        kind, payload = blocks[i]
        nxt = blocks[i + 1] if i + 1 < len(blocks) else None
        if kind == "h" and "فهرست مطالب" in plain(payload[1]) and nxt and nxt[0] == "ul":
            lvl, text = payload
            h = doc.add_heading(level=min(lvl, 5))
            rtl_paragraph(h)
            add_inline(h, clean(text), size={1: 19, 2: 15, 3: 12.5, 4: 11.5, 5: 11}.get(min(lvl, 5), 11))
            n_h += 1
            toc_block(doc, nxt[1], levels, pagemap)
            i += 2
            continue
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
        i += 1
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


def toc_cores(md):
    """ترتیب قلم‌های فهرست (برای تطبیق با رندر و پرکردن شمارۀ صفحه)."""
    blocks = parse_blocks(md)
    out = []
    for i, (kind, payload) in enumerate(blocks):
        if kind == "h" and "فهرست مطالب" in plain(payload[1]):
            if i + 1 < len(blocks) and blocks[i + 1][0] == "ul":
                out = [plain(t) for _lvl, t in blocks[i + 1][1] if plain(t)]
            break
    return out


def build(md, ver, ver_ascii, pagemap=None, out=None):
    doc = Document()
    sec = setup(doc)
    nh, nt, npg = render(doc, parse_blocks(md), ver, pagemap)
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

    out = pathlib.Path(out or (DOCS / ("LESSON_PLAN_MASTER-v%s.docx" % ver_ascii)))
    doc.save(out)
    return out, (nh, nt, npg)


def main():
    md = SRC.read_text(encoding="utf-8")
    ver = version_of(md)
    fa2en = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
    ver_ascii = ver.replace("٫", ".").translate(fa2en)
    out = DOCS / ("LESSON_PLAN_MASTER-v%s.docx" % ver_ascii)
    pagemap = None

    if "--pagemap" in sys.argv:
        # گذر ۱: نسخۀ موقت → رندر Word → شمارۀ صفحۀ هر عنوان
        TMP.mkdir(parents=True, exist_ok=True)
        tmp = TMP / ("pass1-v%s.docx" % ver_ascii)
        build(md, ver, ver_ascii, None, tmp)
        pdf = render_pdf(tmp, TMP / ("pass1-v%s.pdf" % ver_ascii))
        if pdf:
            try:
                pagemap = measure_pages(pdf, toc_cores(md))
            except ImportError:
                print("⚠️ pymupdf نصب نیست؛ فهرست بدون شمارۀ صفحه.")
            if pagemap:
                PAGEMAP.parent.mkdir(parents=True, exist_ok=True)
                PAGEMAP.write_text(json.dumps(pagemap, ensure_ascii=False, indent=0),
                                   encoding="utf-8")
                print("  pagemap: %d/%d عنوان" % (len(pagemap), len(toc_cores(md))))

    if pagemap is None and PAGEMAP.exists():
        pagemap = json.loads(PAGEMAP.read_text(encoding="utf-8"))

    out, (nh, nt, npg) = build(md, ver, ver_ascii, pagemap, out)
    print("written:", out)
    print("  %d heading · %d table · %d paragraph · %s bytes · pagemap=%s"
          % (nh, nt, npg, out.stat().st_size, len(pagemap or {})))
    return 0


if __name__ == "__main__":
    sys.exit(main())
