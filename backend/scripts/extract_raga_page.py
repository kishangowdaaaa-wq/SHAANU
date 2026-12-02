
import json
import re
from pathlib import Path

import pymupdf


PDF_PATH = Path("data/sources/RagaPravaham_English.pdf")
OUTPUT_PATH = Path("data/staging/raga_page_65_preview.json")

PAGE_NUMBER = 65
ROW_TOLERANCE = 2.5


def get_rows(page):
    words = sorted(
        page.get_text("words"),
        key=lambda word: (word[1], word[0]),
    )

    rows = []

    for word in words:
        x0, y0, x1, y1, text = word[:5]

        if not rows or abs(y0 - rows[-1]["y"]) > ROW_TOLERANCE:
            rows.append({"y": y0, "words": []})

        rows[-1]["words"].append((x0, text))

    return rows


def split_columns(row):
    columns = {
        "name": [],
        "variant": [],
        "arohanam": [],
        "avarohanam": [],
        "source": [],
    }

    for x, text in sorted(row["words"]):
        if x < 205:
            columns["name"].append(text)
        elif x < 235:
            columns["variant"].append(text)
        elif x < 365:
            columns["arohanam"].append(text)
        elif x < 485:
            columns["avarohanam"].append(text)
        else:
            columns["source"].append(text)

    return {key: " ".join(value).strip() for key, value in columns.items()}


def extract_page(page):
    records = []
    current = None

    for row in get_rows(page):
        data = split_columns(row)

        name_text = data["name"]
        variant_text = data["variant"]
        arohanam = data["arohanam"]
        avarohanam = data["avarohanam"]
        source = data["source"]

        combined = " ".join(data.values())

        # Preserve explanatory notes; never treat them as scales.
        if "PRATI" in combined.upper():
            if current:
                current["notes"].append(combined)
            continue

        # A numbered raga entry starts a new record.
        match = re.match(r"^(\d+)\.?\s*(.+)$", name_text)

        if match:
            current = {
                "entry_number": int(match.group(1)),
                "name": match.group(2).strip(),
                "aliases": [],
                "variants": [],
                "notes": [],
                "pdf_page": PAGE_NUMBER,
            }
            records.append(current)

        # A parenthetical name without scales is treated as an alias.
        elif name_text and name_text.startswith("(") and current:
            current["aliases"].append(name_text)

        if not current:
            continue

        # Ignore rows that do not contain both scale columns.
        if not arohanam or not avarohanam:
            continue

        variant_number = None

        if variant_text.isdigit():
            variant_number = int(variant_text)

        current["variants"].append({
            "variant_number": variant_number,
            "arohanam": arohanam,
            "avarohanam": avarohanam,
            "source_code": source or None,
            "pdf_page": PAGE_NUMBER,
            "row_y": round(row["y"], 2),
            "raw_row": combined,
        })

    return records


def main():
    if not PDF_PATH.exists():
        raise FileNotFoundError(PDF_PATH)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    with pymupdf.open(PDF_PATH) as document:
        page = document[PAGE_NUMBER - 1]
        records = extract_page(page)

    OUTPUT_PATH.write_text(
        json.dumps(records, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print("Extraction preview created!")
    print("PDF page:", PAGE_NUMBER)
    print("Raga entries:", len(records))
    print("Scale variants:", sum(len(r["variants"]) for r in records))
    print("Output:", OUTPUT_PATH)

    for record in records:
        print(
            f"{record['entry_number']}. {record['name']}: "
            f"{len(record['variants'])} variants"
        )


if __name__ == "__main__":
    main()
