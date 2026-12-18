# -*- coding: utf-8 -*-
"""اجرا: python docs/lesson-plan/tools/integrity.py

راستی‌آزمایی یکپارچگی سند جامع:
۱) هر خط سند مادر باید عیناً در MASTER باشد (عنوان‌ها با یک # اضافه).
۲) شمار برچسب‌های منبع در MASTER = مجموع سه سند مادر.
۳) فهرست خروجی خط‌های جاافتاده (باید خالی باشد)."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[3]
D = ROOT / "docs" / "lesson-plan"
PARENTS = ["LESSON_PLAN_REFERENCE.md", "LESSON_PLAN_BOOK_AUDIT.md", "LESSON_PLAN_GUIDE.md"]
master_lines = (D / "LESSON_PLAN_MASTER.md").read_text(encoding="utf-8").split("\n")
mset = set(master_lines)

missing_total = 0
for name in PARENTS:
    lines = (D / name).read_text(encoding="utf-8").split("\n")
    miss = []
    for i, l in enumerate(lines, 1):
        if i == 1 and l.startswith("# "):
            continue                      # H1 مادر حذف شده (عنوان مادر در چسب)
        if not l.strip():
            continue
        want = ("#" + l) if re.match(r"^#{2,4} ", l) and not l.startswith("#####") else l
        if want not in mset:
            miss.append((i, l[:90]))
    print("%-28s lines=%-4d missing=%d" % (name, len(lines), len(miss)))
    for i, s in miss[:8]:
        print("     L%-4d %s" % (i, s))
    missing_total += len(miss)

pat = re.compile(r"\[(کتاب|نقشه|سامانه|خلاء)")
def cnt(txt):
    c = {}
    for m in pat.finditer(txt):
        c[m.group(1)] = c.get(m.group(1), 0) + 1
    return c

mt = (D / "LESSON_PLAN_MASTER.md").read_text(encoding="utf-8")
# خط‌های فهرست مطالبِ تولیدشده، برچسب عنوان مادر را تکرار می‌کنند → در شمارش لحاظ نمی‌شوند
body_only = "\n".join(l for l in master_lines if not re.match(r"^- \*\*(الف|ب|پ) ", l))
sums = {}
for name in PARENTS:
    for k, v in cnt((D / name).read_text(encoding="utf-8")).items():
        sums[k] = sums.get(k, 0) + v
i0 = next(i for i, l in enumerate(master_lines) if l.startswith("## مجموعۀ"))
merged = "\n".join(master_lines[i0:])
print("\ntags  MASTER(merged bodies only)=%s" % cnt(merged))
print("tags  SUM(parents)=%s" % sums)
print("      glue tags (شناسنامۀ نسخه‌ای + فهرست مطالب) =", {k: cnt(mt)[k] - cnt(merged).get(k, 0) for k in cnt(mt)})
print("\nRESULT: missing_lines=%d  tags_ok=%s" % (missing_total, cnt(merged) == sums))
raise SystemExit(0 if missing_total == 0 and cnt(merged) == sums else 1)
