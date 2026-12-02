
import pymupdf
from pathlib import Path

PDF = Path("data/sources/RagaPravaham_English.pdf")
PAGE_NUMBER = 65  # Human-readable PDF page number

doc = pymupdf.open(PDF)
page = doc[PAGE_NUMBER - 1]

words = page.get_text("words")
words = sorted(words, key=lambda w: (w[1], w[0]))

rows = []

for word in words:
    x0, y0, x1, y1, text = word[:5]

    if not rows or abs(y0 - rows[-1]["y"]) > 2.5:
        rows.append({"y": y0, "words": []})

    rows[-1]["words"].append((x0, text))

print(f"\nPDF page: {PAGE_NUMBER}")
print("=" * 90)

for row in rows:
    columns = {
        "NAME": [],
        "VARIANT": [],
        "AROHANAM": [],
        "AVAROHANAM": [],
        "SOURCE": [],
    }

    for x, text in sorted(row["words"]):
        if x < 210:
            columns["NAME"].append(text)
        elif x < 230:
            columns["VARIANT"].append(text)
        elif x < 365:
            columns["AROHANAM"].append(text)
        elif x < 485:
            columns["AVAROHANAM"].append(text)
        else:
            columns["SOURCE"].append(text)

    print(f"\nY={row['y']:.1f}")
    for name, values in columns.items():
        if values:
            print(f"  {name:12}: {' '.join(values)}")

doc.close()
