
import argparse
import json
from collections import defaultdict
from pathlib import Path

from sqlalchemy import select

from app.database.connection import SessionLocal
from app.models.raga import Raga
from app.models.raga_source import RagaSource
from app.models.raga_variant import RagaVariant

INPUT = Path("data/staging/all_melakarta_ragas_corrected_draft.json")
SOURCE_CODE = "RP"


def normalized_name(name):
    return " ".join(name.casefold().split())


def load_catalogue():
    with INPUT.open(encoding="utf-8") as f:
        return json.load(f)


def prepare_groups(data):
    groups = defaultdict(list)
    for entry in data["entries"]:
        groups[normalized_name(entry["name"])].append(entry)
    return groups


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    data = load_catalogue()
    groups = prepare_groups(data)
    db = SessionLocal()

    try:
        source = db.scalar(
            select(RagaSource).where(
                RagaSource.source_code == SOURCE_CODE
            )
        )
        if source is None:
            raise RuntimeError("Raga Pravaham source RP not found.")

        source_id = source.id

        existing_ragas = db.scalars(select(Raga)).all()
        by_name = {
            normalized_name(r.name): r for r in existing_ragas
        }

        existing_melas = {
            r.melakarta_number
            for r in existing_ragas
            if r.melakarta_number is not None
        }
        if len(existing_melas) != 72:
            raise RuntimeError(
                f"Expected 72 existing Melakarta records; "
                f"found {len(existing_melas)}. Import stopped."
            )

        stats = {
            "catalogue_entries": len(data["entries"]),
            "unique_names": len(groups),
            "new_ragas": 0,
            "existing_ragas_reused": 0,
            "variants_inserted": 0,
            "variants_already_present": 0,
            "manual_variants": 0,
            "review_variants": 0,
            "unverified_variants": 0,
        }

        
        for key, entries in groups.items():
            first = entries[0]
            raga = by_name.get(key)

            if raga is None:
                raga = Raga(
                    name=first["name"],
                    aliases=first.get("aliases") or [],
                    category="Janya raga",
                    melakarta_number=None,
                    parent_melakarta_number=None,
                    parent_melakarta_numbers=[],
                    classification_status="catalogue_extracted",
                    scale_verified=False,
                    source="Raga Pravaham",
                    notes="Imported from Raga Pravaham catalogue.",
                )

                if args.apply:
                    db.add(raga)
                    db.flush()
                    by_name[key] = raga

                stats["new_ragas"] += 1

            else:
                # Reuse canonical records without changing their
                # established category or parent relationships.
                stats["existing_ragas_reused"] += 1


            # A dry-run checks existing records without creating new ones.
            for entry in entries:
                for variant in entry.get("variants", []):
                    status = variant.get(
                        "verification_status", "unverified"
                    )
                    if status not in {
                        "manually_verified", "needs_review"
                    }:
                        status = "unverified"

                    stats[{
                        "manually_verified": "manual_variants",
                        "needs_review": "review_variants",
                        "unverified": "unverified_variants",
                    }[status]] += 1

            if args.apply:
                        db.add(RagaVariant(
                            # Keep all your existing fields here.
                        ))

            for entry in entries:
                for variant in entry.get("variants", []):
                    pages = variant.get("pdf_pages") or []
                    codes = variant.get("source_codes") or []
                    page_text = ", ".join(map(str, pages))
                    source_entry = ", ".join(codes)

                    duplicate = db.scalar(
                        select(RagaVariant.id).where(
                            RagaVariant.raga_id == raga.id,
                            RagaVariant.variant_number
                            == variant.get("variant_number"),
                            RagaVariant.melakarta_number
                            == entry.get("melakarta_number"),
                            RagaVariant.source_id == source_id,
                            RagaVariant.source_page == page_text,
                            RagaVariant.source_entry == source_entry,
                            RagaVariant.arohanam
                            == variant.get("arohanam", ""),
                            RagaVariant.avarohanam
                            == variant.get("avarohanam", ""),
                        ).limit(1)
                    )

                       
                    metadata = {
                        "entry_number": entry.get("entry_number"),
                        "melakarta_number": entry.get(
                            "melakarta_number"
                        ),
                        "melakarta_source_name": entry.get(
                            "melakarta_source_name"
                        ),
                        "arohanam_raw": variant.get("arohanam_raw"),
                        "avarohanam_raw": variant.get("avarohanam_raw"),
                        "source_codes": codes,
                        "source_codes_raw": variant.get(
                            "source_codes_raw", []
                        ),
                        "raw_rows": variant.get("raw_rows", []),
                        "arohanam_swara_count": variant.get(
                            "arohanam_swara_count"
                        ),
                        "avarohanam_swara_count": variant.get(
                            "avarohanam_swara_count"
                        ),
                        "arohanam_classification": variant.get(
                            "arohanam_classification"
                        ),
                        "avarohanam_classification": variant.get(
                            "avarohanam_classification"
                        ),
                        "combined_classification": variant.get(
                            "combined_classification"
                        ),
                        "variant_notes": variant.get("notes", []),
                        "entry_notes": entry.get("notes", []),
                    }

                    
                    duplicate = db.scalar(
                        select(RagaVariant.id).where(
                            RagaVariant.raga_id == raga.id,
                            RagaVariant.variant_number
                            == variant.get("variant_number"),
                            RagaVariant.melakarta_number
                            == entry.get("melakarta_number"),
                            RagaVariant.source_id == source_id,
                            RagaVariant.source_page == page_text,
                            RagaVariant.source_entry == source_entry,
                            RagaVariant.arohanam
                            == variant.get("arohanam", ""),
                            RagaVariant.avarohanam
                            == variant.get("avarohanam", ""),
                        ).limit(1)
                    )

                    if duplicate is not None:
                        stats["variants_already_present"] += 1
                        continue

                    stats["variants_inserted"] += 1

                    if args.apply:
                        db.add(RagaVariant(
                            raga_id=raga.id,
                            variant_number=variant.get("variant_number"),
                            melakarta_number=entry.get("melakarta_number"),
                            melakarta_source_name=entry.get(
                                "melakarta_source_name"
                            ),
                            arohanam=variant.get("arohanam", ""),
                            avarohanam=variant.get("avarohanam", ""),
                            extraction_metadata=metadata,
                            source_id=source_id,
                            source_page=page_text,
                            source_entry=source_entry,
                            verification_status=status,
                            is_primary=False,
                            notes="Imported from Raga Pravaham.",
                        ))


            db.flush()

        if args.apply:
            db.commit()
            print("IMPORT COMMITTED.")
        else:
            db.rollback()
            print("DRY RUN ONLY. DATABASE NOT MODIFIED.")

        print(json.dumps(stats, indent=2))
        if args.apply:
            print("Database ragas:", db.query(Raga).count())
            print("Database variants:", db.query(RagaVariant).count())

    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
