
from sqlalchemy import select

from app.database.connection import SessionLocal
from app.models.raga import Raga
from app.knowledge.catalog import ALL_RAGAS, MELAKARTA_NAMES


def seed_ragas():
    db = SessionLocal()

    inserted = 0
    updated = 0

    try:
        for item in ALL_RAGAS:
            number = item.get("melakarta_number")

            existing = db.scalar(
                select(Raga).where(Raga.name == item["name"])
            )

            # Determine whether the scale has a usable reference.
            arohanam = item.get("arohanam") or ""
            avarohanam = item.get("avarohanam") or ""

            scale_verified = (
                item.get("classification_status") == "scale_reference_verified"
                or (
                    item.get("category") == "Melakarta"
                    and bool(arohanam.strip() and avarohanam.strip())
                )
            )

            data = {
                "name": item["name"],
                "aliases": item.get("aliases") or [],
                "category": item.get("category") or "Janya raga",
                "melakarta_number": number,
                "chakra": item.get("chakra"),
                "arohanam": arohanam,
                "avarohanam": avarohanam,
                "parent_melakarta_number": item.get(
                    "parent_melakarta_number"
                ),
                "parent_melakarta_numbers": item.get(
                    "parent_melakarta_numbers"
                ) or [],
                "commonly_associated_melakarta": item.get(
                    "commonly_associated_melakarta"
                ),
                "classification_status": item.get(
                    "classification_status"
                ),
                "scale_verified": scale_verified,
                "source": item.get("source"),
                "notes": item.get("notes"),
            }

            if existing:
                for key, value in data.items():
                    setattr(existing, key, value)

                updated += 1
            else:
                db.add(Raga(**data))
                inserted += 1

        db.commit()

        total = db.scalar(
            select(Raga.id)
        )

        print("Raga database seeding completed!")
        print(f"Inserted: {inserted}")
        print(f"Updated: {updated}")
        print(f"Catalogue records: {len(ALL_RAGAS)}")

        print(
            "Database total:",
            db.query(Raga).count(),
        )

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_ragas()
