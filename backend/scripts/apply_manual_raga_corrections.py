
import argparse
import copy
import json
import re
from pathlib import Path

INPUT_PATH = Path("data/staging/all_melakarta_ragas_normalized.json")
AUDIT_PATH = Path("data/staging/unresolved_source_audit_precise.json")
CORRECTIONS_PATH = Path("data/staging/manual_raga_corrections.json")

OUTPUT_PATH = Path("data/staging/all_melakarta_ragas_corrected_draft.json")
REPORT_PATH = Path("data/staging/consolidated_correction_report.json")

# Bibliography codes confirmed from Raga Pravaham.
VALID_CODES = (
    {chr(c) for c in range(ord("A"), ord("Z") + 1)}
    | {
        chr(a) + chr(b)
        for a in range(ord("A"), ord("B") + 1)
        for b in range(ord("A"), ord("Z") + 1)
    }
    | {"H-2"}
)


def classify(count):
    return {
        4: "Four-swara",
        5: "Audava",
        6: "Shadava",
        7: "Sampoorna",
    }.get(count, f"Other ({count})")


def update_classification(variant):
    aro = variant["arohanam"].split()
    ava = variant["avarohanam"].split()

    aro_count = len(set(aro))
    ava_count = len(set(ava))

    variant["arohanam_swara_count"] = aro_count
    variant["avarohanam_swara_count"] = ava_count
    variant["arohanam_classification"] = classify(aro_count)
    variant["avarohanam_classification"] = classify(ava_count)
    variant["combined_classification"] = (
        f'{variant["arohanam_classification"]}-'
        f'{variant["avarohanam_classification"]}'
    )


def add_note(variant, note):
    notes = variant.get("notes")

    if isinstance(notes, list):
        if note not in notes:
            notes.append(note)
    elif isinstance(notes, str):
        variant["notes"] = [notes, note] if notes else [note]
    else:
        variant["notes"] = [note]


def find_variant(data, name, mela, page, variant_number):
    matches = []

    for entry in data["entries"]:
        if entry["name"].strip().casefold() != name.strip().casefold():
            continue

        if (
            mela is not None
            and entry.get("melakarta_number") != mela
        ):
            continue

        for variant in entry["variants"]:
            if variant.get("variant_number") != variant_number:
                continue

            if page not in variant.get("pdf_pages", []):
                continue

            matches.append((entry, variant))

    return matches


def apply_manual_corrections(result, corrections, report):
    applied = 0

    for correction in corrections:
        if correction.get("verification_status") != "manually_verified":
            continue

        page = correction["pdf_page"]
        matches = find_variant(
            result,
            correction["name"],
            correction.get("melakarta_number"),
            page,
            correction["variant_number"],
        )

        if len(matches) != 1:
            report.append({
                "name": correction["name"],
                "page": page,
                "status": "manual_correction_not_applied",
                "reason": f"Expected one match; found {len(matches)}",
            })
            continue

        entry, variant = matches[0]

        old = {
            "arohanam": variant["arohanam"],
            "avarohanam": variant["avarohanam"],
            "source_codes": variant.get("source_codes", []),
        }

        variant["arohanam_raw"] = correction["arohanam"]
        variant["avarohanam_raw"] = correction["avarohanam"]
        variant["arohanam"] = correction["arohanam"]
        variant["avarohanam"] = correction["avarohanam"]

        if "source_codes" in correction:
            variant["source_codes"] = correction["source_codes"]
            variant["source_codes_raw"] = correction["source_codes"]

        variant["verification_status"] = "manually_verified"
        add_note(variant, "Scale manually corrected after PDF inspection.")
        update_classification(variant)

        report.append({
            "name": entry["name"],
            "page": page,
            "variant_number": correction["variant_number"],
            "status": "manually_verified_applied",
            "before": old,
            "after": {
                "arohanam": variant["arohanam"],
                "avarohanam": variant["avarohanam"],
                "source_codes": variant.get("source_codes", []),
            },
        })

        applied += 1

    return applied


def detect_simple_boundary_fix(item):
    """
    Accept only a single-row, unambiguous pattern:
    raw row ends in 'S CODE',
    existing source begins 'S CODE',
    and descending scale is missing its final S.
    """

    raw_rows = item.get("raw_rows") or []
    source_codes = item.get("original_source_codes") or []

    if len(raw_rows) != 1 or len(source_codes) != 1:
        return None

    match = re.search(r"\bS\s+([A-Z]{1,2}|H-2)\s*$", raw_rows[0].strip())

    if not match:
        return None

    code = match.group(1)

    if code not in VALID_CODES:
        return None

    original_source = str(source_codes[0]).strip()

    if original_source != f"S {code}":
        return None

    ava = (item.get("avarohanam") or "").split()

    if not ava or ava[-1] == "S":
        return None

    aro = (item.get("arohanam") or "").split()

    if not aro or aro[-1] != "S":
        return None

    return {
        "arohanam": " ".join(aro),
        "avarohanam": " ".join(ava + ["S"]),
        "source_codes": [code],
    }


def apply_boundary_candidates(result, audit, report):
    applied = 0
    skipped = 0

    for item in audit:
        candidate = detect_simple_boundary_fix(item)

        if candidate is None:
            skipped += 1
            continue

        page_values = item.get("pages") or []

        if len(page_values) != 1:
            skipped += 1
            continue

        page = page_values[0]

        matches = find_variant(
            result,
            item["name"],
            item.get("melakarta_number"),
            page,
            item["variant_number"],
        )

        if len(matches) != 1:
            report.append({
                "name": item["name"],
                "page": page,
                "status": "boundary_fix_skipped",
                "reason": f"Expected one matching variant; found {len(matches)}",
            })
            skipped += 1
            continue

        entry, variant = matches[0]

        # Do not overwrite a manually verified correction.
        if variant.get("verification_status") == "manually_verified":
            continue

        before = {
            "arohanam": variant["arohanam"],
            "avarohanam": variant["avarohanam"],
            "source_codes": variant.get("source_codes", []),
        }

        variant["arohanam_raw"] = candidate["arohanam"]
        variant["avarohanam_raw"] = candidate["avarohanam"]
        variant["arohanam"] = candidate["arohanam"]
        variant["avarohanam"] = candidate["avarohanam"]
        variant["source_codes"] = candidate["source_codes"]
        variant["source_codes_raw"] = candidate["source_codes"]

        # This is a candidate, NOT a manually verified record.
        variant["verification_status"] = "needs_review"

        add_note(
            variant,
            "Proposed final-S/source boundary correction from raw PDF row; "
            "requires visual verification."
        )

        update_classification(variant)

        report.append({
            "name": entry["name"],
            "melakarta_number": entry.get("melakarta_number"),
            "page": page,
            "variant_number": item["variant_number"],
            "status": "boundary_candidate_created",
            "before": before,
            "after": {
                "arohanam": variant["arohanam"],
                "avarohanam": variant["avarohanam"],
                "source_codes": variant["source_codes"],
            },
        })

        applied += 1

    return applied, skipped


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write the corrected draft and report.",
    )
    args = parser.parse_args()

    with INPUT_PATH.open(encoding="utf-8") as f:
        data = json.load(f)

    with AUDIT_PATH.open(encoding="utf-8") as f:
        audit = json.load(f)

    with CORRECTIONS_PATH.open(encoding="utf-8") as f:
        corrections = json.load(f).get("corrections", [])

    result = copy.deepcopy(data)
    report = []

    manual_count = apply_manual_corrections(
        result, corrections, report
    )

    boundary_count, skipped_count = apply_boundary_candidates(
        result, audit, report
    )

    result["variant_count"] = sum(
        len(entry["variants"]) for entry in result["entries"]
    )

    report_data = {
        "mode": "apply" if args.apply else "dry_run",
        "input": str(INPUT_PATH),
        "output": str(OUTPUT_PATH) if args.apply else None,
        "total_entries": len(result["entries"]),
        "total_variants": result["variant_count"],
        "manual_corrections_applied": manual_count,
        "automatic_boundary_candidates": boundary_count,
        "ambiguous_or_unmatched_skipped": skipped_count,
        "results": report,
    }

    print(json.dumps(report_data, indent=2, ensure_ascii=False))

    if args.apply:
        OUTPUT_PATH.write_text(
            json.dumps(result, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

        REPORT_PATH.write_text(
            json.dumps(report_data, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

        print("\nCORRECTED DRAFT:", OUTPUT_PATH)
        print("CORRECTION REPORT:", REPORT_PATH)
    else:
        print("\nDRY RUN ONLY. No files were modified.")


if __name__ == "__main__":
    main()
