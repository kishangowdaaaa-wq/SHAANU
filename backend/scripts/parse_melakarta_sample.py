
import json
import re
from pathlib import Path

RAW_PATH = Path("data/staging/raga_pravaham_raw.json")
OUTPUT_PATH = Path("data/staging/melakarta_01_sample.json")

data = json.loads(RAW_PATH.read_text(encoding="utf-8"))

entries = []
current_entry = None
current_variant = None


def column_text(row, name):
    return " ".join(row["columns"][name]).strip()


def new_variant(number, row):
    return {
        "variant_number": number,
        "arohanam": column_text(row, "arohanam"),
        "avarohanam": column_text(row, "avarohanam"),
        "source_codes": [column_text(row, "source")] if column_text(row, "source") else [],
        "pdf_page": row["_page"],
        "row_y": row["y"],
        "notes": [],
        "raw_rows": [row["raw_text"]],
    }


for page in data["pages"]:
    if page["pdf_page"] not in (64, 65):
        continue

    for original_row in page["rows"]:
        row = dict(original_row)
        row["_page"] = page["pdf_page"]

        name = column_text(row, "name")
        variant_text = column_text(row, "variant")
        arohanam = column_text(row, "arohanam")
        avarohanam = column_text(row, "avarohanam")
        source = column_text(row, "source")

        if not any((name, variant_text, arohanam, avarohanam, source)):
            continue

        entry_match = re.match(r"^\s*(\d{1,3})\.?\s+(.+?)\s*$", name)

        # A new numbered raga entry
        if entry_match:
            entry_number = int(entry_match.group(1))
            raga_name = entry_match.group(2).strip()

            current_entry = {
                "entry_number": entry_number,
                "name": raga_name,
                "aliases": [],
                "melakarta_number": 1,
                "variants": [],
                "notes": [],
                "pdf_page": page["pdf_page"],
                "raw_rows": [row["raw_text"]],
            }
            entries.append(current_entry)

            variant_number = (
                int(variant_text)
                if variant_text.isdigit()
                else 1
            )
            current_variant = new_variant(variant_number, row)
            current_entry["variants"].append(current_variant)
            continue

        if current_entry is None:
            continue

        # A numbered variant belonging to the current raga
        if variant_text.isdigit():
            current_variant = new_variant(int(variant_text), row)
            current_entry["variants"].append(current_variant)
            current_entry["raw_rows"].append(row["raw_text"])
            continue

        # A name-only row is retained as a possible alias
        if name and not arohanam and not avarohanam:
            current_entry["aliases"].append(name)
            current_entry["raw_rows"].append(row["raw_text"])
            continue

        # Non-numeric variant-column content may be a note
        if variant_text or "PRATI" in row["raw_text"].upper():
            note = " ".join(
                part for part in (variant_text, arohanam) if part
            )
            if note:
                current_entry["notes"].append(note)
            current_entry["raw_rows"].append(row["raw_text"])
            continue

        # A scale continuation row
        if current_variant is not None:
            if arohanam:
                current_variant["arohanam"] += (
                    " " + arohanam if current_variant["arohanam"] else arohanam
                )

            if avarohanam:
                current_variant["avarohanam"] += (
                    " " + avarohanam if current_variant["avarohanam"] else avarohanam
                )

            if source:
                current_variant["source_codes"].append(source)

            current_variant["raw_rows"].append(row["raw_text"])
            current_entry["raw_rows"].append(row["raw_text"])


result = {
    "source": "Raga Pravaham, English edition",
    "melakarta_number": 1,
    "pdf_pages": [64, 65],
    "entries": entries,
}

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
OUTPUT_PATH.write_text(
    json.dumps(result, indent=2, ensure_ascii=False),
    encoding="utf-8",
)

print("\nSAMPLE EXTRACTION")
print("=" * 80)
print(f"Raga entries: {len(entries)}")
print(f"Total variants: {sum(len(e['variants']) for e in entries)}")
print(f"Entries with aliases: {sum(bool(e['aliases']) for e in entries)}")

print("\nEXTRACTED RAGAS")
print("=" * 80)

for entry in entries:
    print(
        f"{entry['entry_number']:02d}. {entry['name']} "
        f"| Aliases: {entry['aliases']} "
        f"| Variants: {len(entry['variants'])}"
    )

    for variant in entry["variants"]:
        print(
            f"    Variant {variant['variant_number']}: "
            f"{variant['arohanam']} / {variant['avarohanam']} "
            f"| Sources: {variant['source_codes']}"
        )

    if entry["notes"]:
        print(f"    Notes: {entry['notes']}")

print(f"\nSaved: {OUTPUT_PATH}")
