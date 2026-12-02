
import json
from pathlib import Path

RAW_PATH = Path("data/staging/raga_pravaham_raw.json")

data = json.loads(RAW_PATH.read_text(encoding="utf-8"))

for page in data["pages"]:
    page_number = page["pdf_page"]

    if page_number not in (64, 65):
        continue

    print(f"\n{'=' * 90}")
    print(f"PDF PAGE {page_number}")
    print("=" * 90)

    for row in page["rows"]:
        columns = row["columns"]

        def value(name):
            return " ".join(columns[name])

        print(
            f"Y={row['y']:7.2f} | "
            f"NAME: {value('name'):<27} | "
            f"VAR: {value('variant'):<4} | "
            f"ARO: {value('arohanam'):<25} | "
            f"AVA: {value('avarohanam'):<25} | "
            f"SRC: {value('source')}"
        )
