
import json
from pathlib import Path

import pymupdf


PDF_PATH = Path("data/sources/RagaPravaham_English.pdf")
OUTPUT_PATH = Path("data/staging/raga_pravaham_raw.json")

# The detailed raga tables begin on PDF page 64.
START_PAGE = 64
END_PAGE = 313
ROW_TOLERANCE = 2.5


def extract_page(page, page_number):
    words = sorted(
        page.get_text("words"),
        key=lambda word: (word[1], word[0]),
    )

    rows = []

    for word in words:
        x0, y0, x1, y1, text = word[:5]

        if not rows or abs(y0 - rows[-1]["y"]) > ROW_TOLERANCE:
            rows.append({
                "y": round(y0, 2),
                "words": [],
            })

        rows[-1]["words"].append({
            "x": round(x0, 2),
            "text": text,
        })

    for row in rows:
        row["words"].sort(key=lambda item: item["x"])
        row["raw_text"] = " ".join(
            item["text"] for item in row["words"]
        )

        row["columns"] = {
            "name": [],
            "variant": [],
            "arohanam": [],
            "avarohanam": [],
            "source": [],
        }

        for item in row["words"]:
            x = item["x"]
            text = item["text"]

            if x < 205:
                column = "name"
            elif x < 235:
                column = "variant"
            elif x < 365:
                column = "arohanam"
            elif x < 485:
                column = "avarohanam"
            else:
                column = "source"

            row["columns"][column].append(text)

    return {
        "pdf_page": page_number,
        "page_width": round(page.rect.width, 2),
        "page_height": round(page.rect.height, 2),
        "rows": rows,
    }


def main():
    if not PDF_PATH.exists():
        raise FileNotFoundError(PDF_PATH)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    pages = []

    with pymupdf.open(PDF_PATH) as document:
        end_page = min(END_PAGE, len(document))

        for page_number in range(START_PAGE, end_page + 1):
            page = document[page_number - 1]
            pages.append(extract_page(page, page_number))

            if page_number % 25 == 0:
                print(f"Extracted through PDF page {page_number}")

    result = {
        "source_file": PDF_PATH.name,
        "total_pdf_pages": len(pages),
        "first_page": START_PAGE,
        "last_page": end_page,
        "row_tolerance": ROW_TOLERANCE,
        "pages": pages,
    }

    OUTPUT_PATH.write_text(
        json.dumps(result, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    total_rows = sum(len(page["rows"]) for page in pages)
    total_words = sum(
        len(row["words"])
        for page in pages
        for row in page["rows"]
    )

    print("\nRAW EXTRACTION COMPLETE")
    print("Pages:", len(pages))
    print("Rows:", total_rows)
    print("Words:", total_words)
    print("Output:", OUTPUT_PATH)


if __name__ == "__main__":
    main()
