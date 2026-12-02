
import json
from pathlib import Path

RAW_PATH = Path("data/staging/raga_pravaham_raw.json")
data = json.loads(RAW_PATH.read_text(encoding="utf-8"))

for page in data["pages"]:
    if page["pdf_page"] not in (72, 73):
        continue

    print(f"\n{'=' * 100}")
    print(f"PDF PAGE {page['pdf_page']}")
    print("=" * 100)

    for row in page["rows"]:
        columns = row["columns"]

        def get(name):
            return " ".join(columns[name])

        name = get("name")
        variant = get("variant")
        aro = get("arohanam")
        ava = get("avarohanam")
        source = get("source")

        if any((name, variant, aro, ava, source)):
            print(
                f"Y={row['y']:7.2f} | "
                f"NAME={name:<28} | "
                f"VAR={variant:<5} | "
                f"ARO={aro:<28} | "
                f"AVA={ava:<28} | "
                f"SRC={source}"
            )
