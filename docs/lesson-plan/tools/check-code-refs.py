# -*- coding: utf-8 -*-
"""سراج ارجاعات کدی سند: فایل هست؟ بازۀ سطر در محدودۀ فایل است؟ نمادِ همان بند در آن بازه هست؟

قرارداد سند: نمادها پیش از ارجاع می‌آیند و ارجاع در پرانتز/برچسب بعدشان است —
مثال: `GroupEndurance` · `GroupSpeed` (`backend/src/.../LessonPlan.cs:115-121`).
بنابراین هر نماد با ارجاعِ **بعد از خودش** سنجیده می‌شود (نه با ارجاع‌های دیگر سطر).

اجرا:
    python docs/lesson-plan/tools/check-code-refs.py [مسیر-md]      # پیش‌فرض: سند جامع
    python docs/lesson-plan/tools/check-code-refs.py docs/lesson-plan/LESSON_PLAN_REFERENCE.md

خروجی:
    OK            فایل + بازه + نماد‌ها درست
    PATH-ABBREV   مسیر با «...» کوتاه شده (قابل پذیرش، اما پیشنهاد: مسیر کامل)
    FILE-NOT-FOUND / OUT-OF-RANGE / SYMBOL-not-in-range / AMBIGUOUS  ← خطا
"""
import pathlib
import re
import sys

D = pathlib.Path(__file__).resolve().parents[3]
DEFAULT = D / "docs" / "lesson-plan" / "LESSON_PLAN_MASTER.md"
FA = "۰۱۲۳۴۵۶۷۸۹"
DIG = {c: str(i) for i, c in enumerate(FA)}

REF = re.compile(r"((?:[\w\-\.…/]*?)?([\w\-\.]+)\.((?:ts|cs)))(?::|سطر\s*)((?:\d+(?:\s*[-–]\s*\d+)?[،,]?\s*)+)")
SYM = re.compile(r"`([A-Za-z_][A-Za-z0-9_]{2,})`")
STOP = {
    "python", "scripts", "frontend", "backend", "node_modules", "git", "ts", "cs", "md", "docs",
    "daily", "session", "weekly", "biweekly", "monthly", "final", "annual", "input", "select",
    "tab", "report", "plan", "true", "false", "null", "TODO", "DRAFT", "OK",
}

_index = None


def file_index():
    """نخستین بار: نمای نام فایل → مسیرها (فقط سورس، بدون build/dependency)."""
    global _index
    if _index is None:
        _index = {}
        for base in ("backend/src", "backend/tests", "frontend/src", "scripts", "docs"):
            root = D / base
            if not root.exists():
                continue
            for p in root.rglob("*"):
                if p.is_file() and p.suffix in (".cs", ".ts"):
                    _index.setdefault(p.name.lower(), []).append(p)
    return _index


def index(name):
    return file_index().get(name.lower(), [])


def resolve(abbrev_fold, stem, ext):
    """مسیر ارجاع → فایل واقعی ریپو. اگر نام کامل داده نشده، از نمای نام فایل کمک می‌گیرد."""
    name = stem + "." + ext
    hits = index(name)
    if len(hits) == 1:
        return hits[0], None
    if not hits:
        return None, "FILE-NOT-FOUND"
    tail = (abbrev_fold or "").replace("…", "").replace("...", "/").strip("/")
    if tail:
        pref = [h for h in hits if tail in h.as_posix()]
        if len(pref) == 1:
            return pref[0], None
    return None, "AMBIGUOUS(%d)" % len(hits)


def read_lines(path):
    return path.read_text(encoding="utf-8-sig").split("\n")


def main():
    md = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    if not md.is_absolute():
        md = D / md
    bad = 0
    tot = 0
    abbrev = 0
    for no, raw in enumerate(md.read_text(encoding="utf-8").split("\n"), 1):
        refs = list(REF.finditer(raw))
        if not refs:
            continue
        for k, m in enumerate(refs):
            rel_fold, stem, ext, spec = m.group(1), m.group(2), m.group(3), m.group(4)
            rngs = []
            for part in re.split(r"[،,]", spec):
                part = "".join(DIG.get(c, c) for c in part).strip()
                if not part:
                    continue
                mm = re.match(r"(\d+)\s*[-–]\s*(\d+)", part)
                rngs.append((int(mm.group(1)), int(mm.group(2))) if mm else (int(part), int(part)))
            tot += len(rngs)
            is_abbrev = "…" in rel_fold or "..." in rel_fold
            if is_abbrev:
                abbrev += 1
            path, err = resolve(rel_fold, stem, ext)
            short = stem + "." + ext
            if err:
                bad += 1
                print("   L%-4d %-14s %s" % (no, err, rel_fold))
                continue
            if is_abbrev:
                print("   L%-4d PATH-ABBREV %-34s → %s"
                      % (no, rel_fold, path.relative_to(D).as_posix()))
            src = read_lines(path)
            for a, b in rngs:
                if a < 1 or a > b or b > len(src):
                    bad += 1
                    print("   L%-4d OUT-OF-RANGE %s:%d-%d (file=%d)" % (no, short, a, b, len(src)))
            # نمادها فقط با ارجاعی سنجیده می‌شوند که بی‌در‌ج پس ازشان در پرانتز آمده باشد
            # (قرارداد سند: «`A` · `B` (path:1-2)»). ارجاع درون متنِ روان، نماد نمی‌گیرد.
            prev = raw[max(0, m.start() - 3):m.start()]
            if prev.rstrip().endswith("(") or prev.rstrip().endswith("»"):
                start = refs[k - 1].end() if k else max(0, m.start() - 260)
                seg = raw[start:m.start()]
                body = "\n".join(src[max(a - 1, 0):min(b, len(src))] for a, b in rngs)
                for sym in SYM.findall(seg):
                    if sym in STOP or sym.isupper():
                        continue
                    if not re.search(r"[a-z]", sym):
                        continue
                    if sym not in body:
                        where = "in file" if sym in "\n".join(src) else "NOWHERE"
                        bad += 1
                        print("   L%-4d SYMBOL %-22s not in %s:%s-%s (%s)"
                              % (no, sym, short, rngs[0][0], rngs[-1][1], where))
    print("فایل: %s" % md)
    print("ارجاع سطر: %d  ·  خطا: %d  ·  مسیر میان‌بر: %d" % (tot, bad, abbrev))
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
