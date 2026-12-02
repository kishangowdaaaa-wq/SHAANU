
import json
from pathlib import Path
from collections import Counter

INPUT = Path("data/staging/all_melakarta_ragas_classified.json")
OUTPUT = Path("data/staging/all_melakarta_ragas_normalized.json")
REPORT = Path("data/staging/source_normalization_report.json")

# Confirmed OCR corrections based on the bibliography and coordinates.
CODE_MAP = {
    "0": "O",
    "A[": "AD",
    "A£": "AE",
    "H2": "H-2",
    "w": "W",
    "x": "X",
    "p": "P",
    "u": "U",
}

VALID_CODES = {
    *[chr(c) for c in range(ord("A"), ord("Z") + 1)],
    *[
        chr(a) + chr(b)
        for a in range(ord("A"), ord("Z") + 1)
        for b in range(ord("A"), ord("Z") + 1)
    ],
    "H-2",
}

data = json.loads(INPUT.read_text(encoding="utf-8"))

correction_counts = Counter()
unresolved = []
variant_total = 0
recovered_nishadam = 0


def classify(count):
    return {
        4: "Four-swara",
        5: "Audava",
        6: "Shadava",
        7: "Sampoorna",
    }.get(count, f"Other ({count})")


def distinct_swara_count(scale):
    return len(set(scale.split()) & set("S R G M P D N".split()))


for entry in data.get("entries", []):
    for variant in entry.get("variants", []):
        variant_total += 1

        original_codes = list(variant.get("source_codes", []))
        variant.setdefault("source_codes_raw", original_codes)

        normalized_codes = []

        for original in original_codes:
            corrected = CODE_MAP.get(original, original)

            if original == "SAC":
                corrected = "AC"

                # Recover the terminal Sa joined to bibliography code AC.
                if entry.get("name", "").strip().casefold() == "nishadam":
                    if 250 in variant.get("pdf_pages", []):
                        scale = variant.get("avarohanam", "").strip()
                        if scale and not scale.split()[-1] == "S":
                            variant["avarohanam"] = scale + " S"

                            count = distinct_swara_count(
                                variant["avarohanam"]
                            )
                            variant["avarohanam_swara_count"] = count
                            variant["avarohanam_classification"] = classify(count)

                            aro_class = variant.get(
                                "arohanam_classification", ""
                            )
                            ava_class = classify(count)
                            variant["combined_classification"] = (
                                f"{aro_class}-{ava_class}"
                            )

                            variant.setdefault("notes", []).append(
                                "Recovered terminal S from OCR-joined "
                                "source token SAC; source reference normalized "
                                "to AC. Original extraction retained."
                            )
                            recovered_nishadam += 1

            if corrected != original:
                correction_counts[f"{original} -> {corrected}"] += 1

            normalized_codes.append(corrected)

            if corrected not in VALID_CODES:
                unresolved.append({
                    "name": entry.get("name"),
                    "melakarta_number": entry.get("melakarta_number"),
                    "pages": variant.get("pdf_pages", []),
                    "original_code": original,
                    "normalized_code": corrected,
                })

        variant["source_codes"] = normalized_codes

# Correct the stale top-level variant count using the actual records.
data["variant_count"] = variant_total

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
OUTPUT.write_text(
    json.dumps(data, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

report = {
    "input_file": str(INPUT),
    "output_file": str(OUTPUT),
    "variants_processed": variant_total,
    "corrections": dict(correction_counts),
    "nishadam_terminal_sa_recoveries": recovered_nishadam,
    "unresolved_source_references": unresolved,
    "database_changed": False,
}

REPORT.write_text(
    json.dumps(report, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

print("=" * 65)
print("SOURCE NORMALIZATION COMPLETE")
print("=" * 65)
print("Variants processed:", variant_total)

print("\nCORRECTIONS")
for correction, count in correction_counts.items():
    print(f"{correction}: {count}")

print("\nNishadam terminal Sa recoveries:", recovered_nishadam)
print("Unresolved source references:", len(unresolved))
print("Normalized dataset:", OUTPUT)
print("Audit report:", REPORT)
print("\nOriginal extraction and classified dataset unchanged.")
print("Database unchanged.")
