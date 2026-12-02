
import pymupdf

PDF_PATH = "data/sources/RagaPravaham_English.pdf"

doc = pymupdf.open(PDF_PATH)

checks = {
    72: (645, 690),
    73: (110, 150),
}

for page_number, (y_min, y_max) in checks.items():
    page = doc[page_number - 1]

    print(f"\n{'=' * 90}")
    print(f"PDF PAGE {page_number}")
    print("=" * 90)

    words = page.get_text("words")

    for word in sorted(words, key=lambda w: (w[1], w[0])):
        x0, y0, x1, y1, text = word[:5]

        if y_min <= y0 <= y_max:
            print(
                f"Y={y0:7.2f} | X={x0:7.2f} | "
                f"TEXT={text}"
            )
