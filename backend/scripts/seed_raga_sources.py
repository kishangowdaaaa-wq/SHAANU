from app.database.connection import SessionLocal
from app.models import RagaSource


SOURCES = [
    {
        "source_code": "RP",
        "title": "Raga Pravaham",
        "author": None,
        "publisher": None,
        "publication_year": None,
        "edition": "English edition",
        "source_type": "reference_book",
        "notes": (
            "Reference for Carnatic raga names, scale variants, "
            "arohanam, avarohanam and source citations. "
            "Bibliographic details to be verified."
        ),
    }
]


def seed_sources():
    db = SessionLocal()

    try:
        for item in SOURCES:
            source = (
                db.query(RagaSource)
                .filter(RagaSource.source_code == item["source_code"])
                .first()
            )

            if source:
                for key, value in item.items():
                    setattr(source, key, value)
            else:
                db.add(RagaSource(**item))

        db.commit()

        print("Raga sources seeded successfully!")
        print("Total sources:", db.query(RagaSource).count())

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_sources()