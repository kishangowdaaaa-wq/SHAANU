
import json
import re
from pathlib import Path

RAW_PATH = Path("data/staging/raga_pravaham_raw.json")
INDEX_PATH = Path("data/staging/melakarta_section_index.json")

OUTPUT_PATH = Path("data/staging/all_melakarta_ragas.json")
REVIEW_PATH = Path("data/staging/melakarta_review.json")

FIRST_PAGE = 64
LAST_PAGE = 313

SWARA_PATTERN = re.compile(r"[SRGMPDN]+", re.IGNORECASE)
ENTRY_PATTERN = re.compile(r"^\s*(\d{1,3})\.?\s+(.+?)\s*$")


def col(row, name):
    return " ".join(row["columns"][name]).strip()


def normalize_swaras(value):
    """
    Split joined Carnatic swara letters.
    Preserve sequence and repetitions.
    """
    groups = SWARA_PATTERN.findall(value.upper())
    return " ".join(
        letter
        for group in groups
        for letter in group
    )


def is_scale_text(value):
    if not value:
        return True

    cleaned = re.sub(r"[\sSRGMPDN]", "", value.upper())
    return cleaned == ""


def make_variant(number, row, page_number):
    aro = col(row, "arohanam")
    ava = col(row, "avarohanam")
    source = col(row, "source")

    return {
        "variant_number": number,
        "arohanam_raw": aro,
        "avarohanam_raw": ava,
        "arohanam": normalize_swaras(aro),
        "avarohanam": normalize_swaras(ava),
        "source_codes": [source] if source else [],
        "pdf_pages": [page_number],
        "notes": [],
        "raw_rows": [row["raw_text"]],
    }


def add_unique(items, value):
    if value and value not in items:
        items.append(value)


def process_section(section, pages):
    entries = []
    current_entry = None
    current_variant = None

    for page in pages:
        page_number = page["pdf_page"]

        for row in page["rows"]:
            name = col(row, "name")
            variant_text = col(row, "variant")
            aro = col(row, "arohanam")
            ava = col(row, "avarohanam")
            source = col(row, "source")

            if not any((name, variant_text, aro, ava, source)):
                continue

            # Detect a new numbered raga entry.
            entry_match = ENTRY_PATTERN.match(name)

            if entry_match:
                entry_number = int(entry_match.group(1))
                raga_name = entry_match.group(2).strip()

                # Avoid treating column headers as ragas.
                if raga_name.lower() in {
                    "name of raga",
                    "name of ra ga",
                }:
                    continue

                current_entry = {
                    "entry_number": entry_number,
                    "name": raga_name,
                    "aliases": [],
                    "melakarta_number": section["melakarta_number"],
                    "melakarta_source_name": section["source_name"],
                    "variants": [],
                    "notes": [],
                    "pdf_pages": [page_number],
                    "raw_rows": [row["raw_text"]],
                }
                entries.append(current_entry)

                number = (
                    int(variant_text)
                    if variant_text.isdigit()
                    else 1
                )

                current_variant = make_variant(
                    number, row, page_number
                )
                current_entry["variants"].append(current_variant)
                continue

            if current_entry is None:
                continue

            # A separate numbered variant.
            if variant_text.isdigit():
                current_variant = make_variant(
                    int(variant_text), row, page_number
                )
                current_entry["variants"].append(current_variant)
                current_entry["raw_rows"].append(row["raw_text"])
                add_unique(current_entry["pdf_pages"], page_number)
                continue

            # Name-only rows are possible aliases.
            if name and not aro and not ava:
                alias = name.strip().strip("()")
                add_unique(current_entry["aliases"], alias)
                current_entry["raw_rows"].append(row["raw_text"])
                continue

            # Preserve editorial notes.
            if (
                variant_text
                or "PRATI" in row["raw_text"].upper()
                or "MADHYAMA" in row["raw_text"].upper()
            ):
                note = " ".join(
                    part for part in (variant_text, aro) if part
                )
                if note:
                    add_unique(current_entry["notes"], note)

                current_entry["raw_rows"].append(row["raw_text"])
                continue

            # Scale continuation: process ascending and descending
            # columns independently.
            if current_variant is not None:
                if aro:
                    current_variant["arohanam_raw"] = (
                        current_variant["arohanam_raw"] + " " + aro
                    ).strip()
                    current_variant["arohanam"] = normalize_swaras(
                        current_variant["arohanam_raw"]
                    )

                if ava:
                    current_variant["avarohanam_raw"] = (
                        current_variant["avarohanam_raw"] + " " + ava
                    ).strip()
                    current_variant["avarohanam"] = normalize_swaras(
                        current_variant["avarohanam_raw"]
                    )

                if source:
                    add_unique(current_variant["source_codes"], source)

                add_unique(current_variant["pdf_pages"], page_number)
                current_variant["raw_rows"].append(row["raw_text"])
                current_entry["raw_rows"].append(row["raw_text"])
                add_unique(current_entry["pdf_pages"], page_number)

    return entries


def review_entries(entries):
    review = []

    for entry in entries:
        if not entry["variants"]:
            review.append({
                "raga": entry["name"],
                "melakarta": entry["melakarta_number"],
                "issue": "No scale variants detected",
                "pages": entry["pdf_pages"],
            })

        for variant in entry["variants"]:
            issues = []

            if not variant["arohanam_raw"]:
                issues.append("Missing arohanam")

            if not variant["avarohanam_raw"]:
                issues.append("Missing avarohanam")

            if not variant["source_codes"]:
                issues.append("Missing source code")

            if not is_scale_text(variant["arohanam_raw"]):
                issues.append("Unusual arohanam characters")

            if not is_scale_text(variant["avarohanam_raw"]):
                issues.append("Unusual avarohanam characters")

            if issues:
                review.append({
                    "raga": entry["name"],
                    "melakarta": entry["melakarta_number"],
                    "variant": variant["variant_number"],
                    "issues": issues,
                    "pages": variant["pdf_pages"],
                    "arohanam_raw": variant["arohanam_raw"],
                    "avarohanam_raw": variant["avarohanam_raw"],
                })

    return review


def main():
    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    index = json.loads(INDEX_PATH.read_text(encoding="utf-8"))

    pages_by_number = {
        page["pdf_page"]: page
        for page in raw["pages"]
    }

    sections = sorted(
        index,
        key=lambda item: item["melakarta_number"],
    )

    all_entries = []

    for i, section in enumerate(sections):
        start_page = section["pdf_page"]

        if i + 1 < len(sections):
            end_page = sections[i + 1]["pdf_page"] - 1
        else:
            end_page = LAST_PAGE

        section_pages = [
            pages_by_number[p]
            for p in range(start_page, end_page + 1)
            if p in pages_by_number
            and FIRST_PAGE <= p <= LAST_PAGE
        ]

        entries = process_section(section, section_pages)
        all_entries.extend(entries)

        print(
            f"Melakarta {section['melakarta_number']:02d}: "
            f"{section['source_name']:<30} "
            f"| Pages {start_page}-{end_page} "
            f"| Entries {len(entries)}"
        )

    review = review_entries(all_entries)

    result = {
        "source": "Raga Pravaham, English edition",
        "extraction_status": "staging_unverified",
        "melakarta_sections": len(sections),
        "raga_entries": len(all_entries),
        "variant_count": sum(
            len(entry["variants"]) for entry in all_entries
        ),
        "entries": all_entries,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    OUTPUT_PATH.write_text(
        json.dumps(result, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    REVIEW_PATH.write_text(
        json.dumps(review, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print("\n" + "=" * 80)
    print("FULL EXTRACTION SUMMARY")
    print("=" * 80)
    print(f"Melakarta sections: {len(sections)}")
    print(f"Raga entries: {len(all_entries)}")
    print(f"Scale variants: {result['variant_count']}")
    print(f"Review flags: {len(review)}")
    print(f"Extracted data: {OUTPUT_PATH}")
    print(f"Review report: {REVIEW_PATH}")


if __name__ == "__main__":
    main()
