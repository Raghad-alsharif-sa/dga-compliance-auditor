#!/usr/bin/env python3
"""
build_standards.py
───────────────────────────────────────────────────────────────────────────
Parses docs/DGA-Standards.xlsx (the DGA Unified Design System / "Platforms
Code" compliance checklist) and produces backend/data/standards.json.

This is a ONE-TIME / re-runnable BUILD step, not something the Express
server does at request time. The running backend only ever reads the
generated standards.json (see backend/services/standardsService.js) — it
never parses the spreadsheet itself. That keeps the runtime dependency
surface small and keeps "the Excel file is the source of truth" honest:
re-run this script whenever docs/DGA-Standards.xlsx changes, commit the
regenerated JSON, and the rest of the app picks it up automatically.

Usage:
    pip install openpyxl --break-system-packages   # one-time
    python3 backend/scripts/build_standards.py

Why Python instead of a Node "xlsx" package: this sandbox/environment has
no npm registry access, while a Python xlsx reader (openpyxl) was already
available. Functionally this is just a build script — it has no bearing on
the running Node/Express service, which has zero new runtime dependencies.
───────────────────────────────────────────────────────────────────────────
WHAT THE SPREADSHEET LOOKS LIKE
Column A: top-level priority grouping ("المعايير الأساسية" / "المعايير
           الثانوية") — only set on the first row of each group.
Column B: standard number (only set on a standard's first/main row).
Column C: standard title, Arabic   (only set on the main row).
Column D: checklist sub-item text, Arabic (only set on detail rows).
Column E: standard title OR checklist sub-item text, English.
Column F: (unused / continuation, always empty in this file).
Column G: "حالة التنفيذ" implementation status (left blank by DGA — not
           a data source, it's a column the auditor would fill in by
           hand; we ignore it).
Column H: المرجع — reference URL (design.dga.gov.sa guideline page).
Column I: توضيح إضافي — additional explanatory note, Arabic.
Column J: رابط ملفات وصور داعمه — supporting file/image link.
Column K: ملاحظات — notes.

Every row with a number in column B starts a new "standard". All rows
until the next numbered row are that standard's detail/checklist rows.
───────────────────────────────────────────────────────────────────────────
CATEGORY MAPPING — HOW IT WAS DECIDED
DGA's own design-system site (the referenceUrl path segment, column H)
already encodes an official taxonomy, e.g.:
    /guidelines/foundations/color-system        → Colors
    /guidelines/foundations/typography           → Typography
    /guidelines/foundations/layout-and-spacing   → Spacing or Layout
    /guidelines/components/forms-and-inputs/*    → Forms
    /guidelines/components/navigational/*        → Navigation
    /guidelines/components/ui-shell/*            → Navigation (header/
                                                    footer/drawer = page
                                                    chrome & wayfinding)
    /guidelines/components/actions|feedback|
        data-display|content-display|...         → Components
    /guidelines/templates/*                       → Layout
This mapping is the primary signal. A handful of standards (37-56) have NO
reference URL at all — these are UX-principle items (consistency,
predictability, RTL/Arabic-first, terminology, help resources, etc.) with
no DGA component page to point to. Those were categorized by reading their
content directly. Nothing here is invented: every standard keeps its
original Arabic/English text and (when present) its real DGA reference
URL; only the *category bucket* it's filed under is an editorial decision,
made transparent in CATEGORY_MAP below so it can be revisited.
───────────────────────────────────────────────────────────────────────────
MEASURABLE vs REFERENCE
Per project requirements, a standard is only "measurable" if the existing
Playwright scanner (backend/scanner.js) actually checks it today. The
scanner currently measures exactly five things: RTL direction, image alt
text, form input labels, button text, and heading (H1) structure. Of
those five, four have a clear, defensible counterpart standard in this
spreadsheet:
    • RTL support     → standard #39 (Arabic-first content / language
                         priority — the closest real standard to "RTL").
    • Heading structure → standard #3 (Typography: approved fonts and
                         "font weights for headings").
    • Button text      → standard #12 (Buttons component standard).
    • Form labels       → standard #34 (Text Input component standard,
                         which explicitly calls out "مسمى الحقل" / field
                         label as part of the component's visual
                         identity).
There is NO standard in this spreadsheet about image alt text — this
checklist is a design-system/UI-consistency checklist, not a WCAG
accessibility checklist, and alt-text-for-images never appears in it
(verified by exhaustively scanning every row for "alt", "نص بديل", image-
related accessibility language, etc.). Rather than invent one, alt text is
intentionally left WITHOUT a related DGA standard — see MEASURED_BY_METRIC
below, where "altText" maps to an empty list. This is a deliberate, honest
gap, not an oversight.
"""

import json
import re
from datetime import datetime, timezone
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent  # backend/
XLSX_PATH = ROOT.parent / "docs" / "DGA-Standards.xlsx"
OUT_PATH = ROOT / "data" / "standards.json"

VALID_CATEGORIES = [
    "accessibility",
    "colors",
    "typography",
    "spacing",
    "components",
    "navigation",
    "forms",
    "layout",
]

# Standard number → category. See module docstring for how this was derived.
CATEGORY_MAP = {
    1: "layout", 2: "colors", 3: "typography", 4: "spacing", 5: "layout",
    6: "components", 7: "layout", 8: "layout", 9: "layout", 10: "layout",
    11: "components", 12: "components", 13: "components", 14: "components",
    15: "components", 16: "navigation", 17: "components", 18: "components",
    19: "components", 20: "forms", 21: "forms", 22: "forms", 23: "forms",
    24: "forms", 25: "navigation", 26: "components", 27: "navigation",
    28: "components", 29: "navigation", 30: "navigation", 31: "components",
    32: "components", 33: "components", 34: "forms", 35: "components",
    36: "forms", 37: "navigation", 38: "components", 39: "accessibility",
    40: "components", 41: "accessibility", 42: "layout", 43: "forms",
    44: "navigation", 45: "navigation", 46: "components", 47: "forms",
    48: "layout", 49: "navigation", 50: "layout", 51: "accessibility",
    52: "accessibility", 53: "layout", 54: "components", 55: "layout",
    56: "components",
}

# Standard number → which scanner-measured metric it corresponds to.
# Only these standards are marked measurable: true. Everything else is a
# Reference Standard. Metric keys match backend/scanner.js's output shape.
MEASURED_BY_NUMBER = {
    39: "rtl",
    3: "headingStructure",
    12: "buttonText",
    34: "formLabels",
}

# The inverse view, including the one metric ("altText") that has no real
# DGA standard match in this spreadsheet. Exposed in standards.json so
# consumers (standardsService, recommendation generator) don't have to
# guess; "altText" is intentionally an empty list — see module docstring.
MEASURED_METRICS = {
    "rtl": [39],
    "headingStructure": [3],
    "buttonText": [12],
    "formLabels": [34],
    "altText": [],
}


def clean(value):
    if value is None:
        return None
    text = str(value).replace("\r\n", "\n").replace("\r", "\n").strip()
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text or None


def main():
    if not XLSX_PATH.exists():
        raise SystemExit(f"Could not find source spreadsheet at {XLSX_PATH}")

    wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
    ws = wb["Sheet1"]
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, values_only=True))

    groups = {}  # number -> list of raw rows belonging to that standard
    priority_group_marker = None
    order = []

    for row in rows:
        a, b = row[0], row[1]
        if clean(a):
            priority_group_marker = clean(a)
        if isinstance(b, (int, float)):
            num = int(b)
            groups[num] = {"priority_group": priority_group_marker, "rows": []}
            order.append(num)
        if order:
            groups[order[-1]]["rows"].append(row)

    standards = []
    for num in order:
        group = groups[num]
        group_rows = group["rows"]
        main_row = group_rows[0]

        title_ar = clean(main_row[2])
        title_en = clean(main_row[4])

        explanation_ar = clean(main_row[8])

        sub_items_ar, sub_items_en = [], []
        reference_url = None
        if main_row[7] and isinstance(main_row[7], str) and main_row[7].startswith("http"):
            reference_url = main_row[7].strip()

        for row in group_rows[1:]:
            d_text = clean(row[3])
            e_text = clean(row[4])
            if d_text:
                sub_items_ar.append(d_text)
            if e_text and not d_text:
                # English-only continuation row (rare) — still capture it.
                sub_items_en.append(e_text)
            elif e_text and d_text:
                sub_items_en.append(e_text)

            if not reference_url and row[7] and isinstance(row[7], str) and row[7].startswith("http"):
                reference_url = row[7].strip()

        description_parts_ar = []
        if explanation_ar:
            description_parts_ar.append(explanation_ar)
        description_parts_ar.extend(sub_items_ar)
        description_ar = "\n".join(description_parts_ar) if description_parts_ar else title_ar

        description_en = " ".join(sub_items_en) if sub_items_en else title_en

        category = CATEGORY_MAP.get(num)
        if category not in VALID_CATEGORIES:
            raise SystemExit(f"Standard #{num} has no valid category mapping")

        measured_metric = MEASURED_BY_NUMBER.get(num)

        standards.append({
            "id": f"DGA-{num}",
            "number": num,
            "title": title_ar or title_en or f"Standard {num}",
            "titleEn": title_en,
            "description": description_ar,
            "descriptionEn": description_en,
            "category": category,
            "referenceUrl": reference_url,
            "source": "DGA-Standards.xlsx",
            "priorityGroup": "essential" if (group["priority_group"] or "").startswith("المعايير الأ") else "secondary",
            "measurable": measured_metric is not None,
            "measuredBy": measured_metric,
        })

    measured_count = sum(1 for s in standards if s["measurable"])
    reference_count = len(standards) - measured_count

    output = {
        "version": "1.0",
        "source": "DGA-Standards.xlsx",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "categories": VALID_CATEGORIES,
        "measuredMetrics": MEASURED_METRICS,
        "counts": {
            "total": len(standards),
            "measured": measured_count,
            "reference": reference_count,
        },
        "standards": standards,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Wrote {OUT_PATH} — {len(standards)} standards "
          f"({measured_count} measured, {reference_count} reference)")
    for cat in VALID_CATEGORIES:
        n = sum(1 for s in standards if s["category"] == cat)
        print(f"  {cat:14s} {n}")


if __name__ == "__main__":
    main()
