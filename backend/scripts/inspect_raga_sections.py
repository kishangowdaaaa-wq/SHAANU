
import json
import re
from pathlib import Path

RAW_PATH = Path("data/staging/raga_pravaham_raw.json")
OUTPUT_PATH = Path("data/staging/melakarta_section_index.json")

data = json.loads(RAW_PATH.read_text(encoding="utf-8"))

sections = []

for page in data["pages"]:
    rows = page["rows"]

    for index, row in enumerate(rows[:8]):
        heading = row["raw_text"].strip()

        if not heading:
            continue

        following = rows[index + 1:index + 4]

        for position, next_row in enumerate(following):
            text = next_row["raw_text"].strip()

            match = re.match(r"^(\d{1,2})\.\s+(.+?)\s*$", text)

            if not match:
                continue

            number = int(match.group(1))

            if not 1 <= number <= 72:
                continue

            # A Melakarta heading must be followed by its scale row.
            if position + 1 >= len(following):
                continue

            scale_text = following[position + 1]["raw_text"].strip()

            if not scale_text.startswith("S "):
                continue

            sections.append({
                "melakarta_number": number,
                "source_name": match.group(2),
                "heading": heading,
                "pdf_page": page["pdf_page"],
            })
            break

sections.sort(key=lambda item: item["melakarta_number"])

numbers = [item["melakarta_number"] for item in sections]
missing = sorted(set(range(1, 73)) - set(numbers))
duplicates = sorted({
    number for number in numbers if numbers.count(number) > 1
})

print("SECTION INDEX")
print("=" * 90)

for item in sections:
    print(
        f"{item['melakarta_number']:02d}. "
        f"{item['source_name']} | Page {item['pdf_page']} | "
        f"{item['heading']}"
    )

print("\nVALIDATION")
print("=" * 90)
print("Sections detected:", len(sections))
print("Unique Melakarta numbers:", len(set(numbers)))
print("Missing numbers:", missing)
print("Duplicate numbers:", duplicates)

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
OUTPUT_PATH.write_text(
    json.dumps(sections, indent=2, ensure_ascii=False),
    encoding="utf-8",
)

print("\nSaved:", OUTPUT_PATH)
