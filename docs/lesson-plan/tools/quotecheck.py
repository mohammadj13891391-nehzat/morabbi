# -*- coding: utf-8 -*-
"""سنجش نهایی: هر نقل‌قول «…» که با برچسب [کتاب ص …] آمده، باید دست‌کم ۸۰٪ واژه‌هایش در همان صفحه(ها) یافت شود."""
import os
import pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[3]
DOCS = ROOT / "docs" / "lesson-plan"
PDF = pathlib.Path(os.environ.get("TARH_DARS_PDF", DOCS / "tools" / "_build" / "tarh-dars.pdf"))
TXT = pathlib.Path(os.environ.get("TARH_DARS_TXT", DOCS / "tools" / "_build" / "tarh-dars-pdf.txt"))
FA = "۰۱۲۳۴۵۶۷۸۹"
DIAC = "\u064b-\u0652\u0670\u0640\u0670"


def nz(s):
    s = unicodedata.normalize("NFKC", s)
    s = re.sub("[" + DIAC + "\u200c\u200d\u200e\u200f\ufeff\u00ad]", "", s)
    s = s.replace("ي", "ی").replace("ك", "ک").replace("ة", "ه")
    for a, b in zip("٠١٢٣٤٥٦٧٨٩", FA):
        s = s.replace(a, b)
    return s


def words(s):
    s = nz(s)
    s = re.sub(r"[^\u0621-\u064a\u06f0-\u06f9\s/،.:؛؟!()«»\-]", " ", s)
    out = []
    for w in re.split(r"[\s/،.:؛?!()«»\-]+", s):
        w = w.replace("\u200c", "").replace("-", "")
        w = re.sub(r"^[والبی]*", "", w) if len(w) > 4 else w
        w = re.sub(r"^(از|به|با|که|خود|در)+", "", w) if len(w) > 5 else w
        w = re.sub(r"^(ها|های|مان|شان|تان|اش|ای|ی)$", "", w)
        if len(w) >= 4 and w not in ("است", "بود", "شود", "میشود", "خود", "کند", "کند.", "نیست", "هست", "باید", "توان"):
            out.append(w)
    return out


def load():
    """دو استخراج از یک کتاب: pymupdf (مستقیم از PDF) و pypdf (از متن کنار‌گذاری‌شده).

    اگر PDF کتاب در دسترس نباشد، مقایسۀ دو استخراج بی‌اثر می‌شود و فقط استخراج
    pypdf به کار می‌رود (این محدودیت در خروجی اعلام می‌شود).
    """
    pym = {}
    if PDF.exists():
        try:
            import pymupdf as fitz
            d = fitz.open(str(PDF))
            pym = {i + 1: nz(pg.get_text()) for i, pg in enumerate(d)}
        except Exception as e:
            print("  ⚠️ pymupdf باز نشد (%s) → فقط استخراج pypdf" % e)
    else:
        print("  ⚠️ PDF کتاب نیست (TARH_DARS_PDF) → فقط استخراج pypdf")
    if not TXT.exists():
        raise SystemExit("متن کتاب یافت نشد: %s — اول: python docs/lesson-plan/tools/extract-pdf.py <pdf>" % TXT)
    raw = TXT.read_text(encoding="utf-8")
    pyp, cur = {}, None
    for line in raw.split("\n"):
        m = re.match(r"===== PAGE (\d+) =====", line.strip())
        if m:
            cur = int(m.group(1)); pyp[cur] = []
        elif cur:
            pyp[cur].append(line)
    pyp = {p: nz(" ".join(v)) for p, v in pyp.items()}
    if not pym:
        pym = pyp
    return pym, pyp


def pages_of(line):
    ps = set()
    for m in re.finditer(r"\[کتاب(?:[^\]]*)?\]|ص\s*\d+", line):
        seg = m.group(0)
        nums = [int(x) for x in re.findall(r"(\d+)", seg)]
        for k, n in enumerate(nums):
            if k and re.search(r"[–—\-]\s*$", seg[:m.start()], 0):
                pass
        ps.update(nums)
    return {p for p in ps if 1 <= p <= 52}


def main():
    pym, pyp = load()
    weak = []
    total = 0
    for f in sorted(DOCS.glob("*.md")):
        for i, line in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
            if "کتاب" not in line:
                continue
            ps = pages_of(line)
            if not ps:
                continue
            pool = " ".join(pym.get(p, "") + " " + pyp.get(p, "") for p in ps)
            for q in re.findall(r"«([^»]{12,240})»", line):
                ws = words(q)
                if len(ws) < 3:
                    continue
                total += 1
                miss = [w for w in ws if w not in pool]
                cov = 1 - len(miss) / len(ws)
                if cov < 0.8:
                    weak.append((round(cov, 2), f.name, i, pages_of(line), q[:100], miss[:8]))
    weak.sort()
    print("checked quotes:", total, " low-coverage:", len(weak))
    for w in weak:
        print(" %.2f %-27s L%-4d %s\n      %s\n      missing: %s" % (w[0], w[1], w[2], w[3], w[4], w[5]))


if __name__ == "__main__":
    main()
