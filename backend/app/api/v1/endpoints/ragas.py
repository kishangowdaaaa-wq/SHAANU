
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.raga import Raga


router = APIRouter()


class SwaraMatchRequest(BaseModel):
    arohanam: list[str]
    avarohanam: list[str]


ALLOWED_SWARAS = {
    "S",
    "R1", "R2", "R3",
    "G1", "G2", "G3",
    "M1", "M2",
    "P",
    "D1", "D2", "D3",
    "N1", "N2", "N3",
}


def serialize_raga(raga: Raga) -> dict:
    """Convert a database Raga record into the existing API response format."""

    return {
        "name": raga.name,
        "aliases": raga.aliases or [],
        "category": raga.category,
        "melakarta_number": raga.melakarta_number,
        "chakra": raga.chakra,
        "arohanam": raga.arohanam or "",
        "avarohanam": raga.avarohanam or "",
        "parent_melakarta_number": raga.parent_melakarta_number,
        "parent_melakarta_numbers": raga.parent_melakarta_numbers or [],
        "commonly_associated_melakarta": (
            raga.commonly_associated_melakarta
        ),
        "classification_status": raga.classification_status,
        "scale_verified": raga.scale_verified,
        "source": raga.source,
        "notes": raga.notes,
    }


def get_all_ragas(db: Session) -> list[dict]:
    """Retrieve the Carnatic raga catalogue from PostgreSQL."""

    statement = (
        select(Raga)
        .order_by(
            Raga.melakarta_number.asc().nulls_last(),
            Raga.name.asc(),
        )
    )

    records = db.scalars(statement).all()

    return [serialize_raga(raga) for raga in records]


def normalize_sequence(sequence: list[str]) -> list[str]:
    return [swara.strip().upper() for swara in sequence]


def catalogue_sequence(scale: str) -> list[str]:
    return scale.upper().split()


def get_parent_numbers(raga: dict) -> list[int]:
    """Return all known parent Melakarta associations."""

    numbers = list(raga.get("parent_melakarta_numbers") or [])

    legacy_number = raga.get("commonly_associated_melakarta")
    primary_number = raga.get("parent_melakarta_number")

    for number in (legacy_number, primary_number):
        if number is not None and number not in numbers:
            numbers.append(number)

    return numbers


def is_janya_of(raga: dict, melakarta_number: int) -> bool:
    """Check whether a Carnatic janya raga belongs to a Melakarta."""

    category = str(raga.get("category") or "").casefold()

    return (
        "janya" in category
        and melakarta_number in get_parent_numbers(raga)
    )


@router.get("/")
def search_ragas(
    q: str | None = Query(
        default=None,
        description="Search Carnatic raga names",
    ),
    melakarta_number: int | None = Query(
        default=None,
        ge=1,
        le=72,
    ),
    db: Session = Depends(get_db),
):
    results = get_all_ragas(db)

    if q:
        term = q.casefold().strip()

        results = [
            raga
            for raga in results
            if term in raga["name"].casefold()
            or any(
                term in alias.casefold()
                for alias in raga.get("aliases", [])
            )
        ]

    if melakarta_number is not None:
        results = [
            raga
            for raga in results
            if (
                raga.get("melakarta_number") == melakarta_number
                or is_janya_of(raga, melakarta_number)
            )
        ]

    return {
        "count": len(results),
        "results": results,
    }


@router.get("/melakarta/{melakarta_number}/janyas")
def get_janya_ragas(
    melakarta_number: int = Path(ge=1, le=72),
    db: Session = Depends(get_db),
):
    """Return the Carnatic janya family associated with a Melakarta."""

    all_ragas = get_all_ragas(db)

    results = [
        raga
        for raga in all_ragas
        if is_janya_of(raga, melakarta_number)
    ]

    results.sort(key=lambda raga: raga["name"].casefold())

    return {
        "melakarta_number": melakarta_number,
        "count": len(results),
        "results": results,
    }


@router.post("/match")
def match_ragas(
    payload: SwaraMatchRequest,
    db: Session = Depends(get_db),
):
    """Find Carnatic ragas matching ascending and descending scales."""

    arohanam = normalize_sequence(payload.arohanam)
    avarohanam = normalize_sequence(payload.avarohanam)

    for sequence_name, sequence in (
        ("Arohanam", arohanam),
        ("Avarohanam", avarohanam),
    ):
        if len(sequence) < 2 or sequence[0] != "S" or sequence[-1] != "S":
            raise HTTPException(
                status_code=422,
                detail=f"{sequence_name} must begin and end with S.",
            )

        invalid = set(sequence) - ALLOWED_SWARAS

        if invalid:
            raise HTTPException(
                status_code=422,
                detail=f"Invalid swara values: {', '.join(sorted(invalid))}",
            )

    exact_matches = []
    possible_matches = []

    all_ragas = get_all_ragas(db)

    user_aro_set = set(arohanam[1:-1])
    user_ava_set = set(avarohanam[1:-1])

    for raga in all_ragas:
        # Only match scales explicitly marked as verified.
        if not raga.get("scale_verified"):
            continue

        raga_aro = catalogue_sequence(raga.get("arohanam", ""))
        raga_ava = catalogue_sequence(raga.get("avarohanam", ""))

        if not raga_aro or not raga_ava:
            continue

        if raga_aro == arohanam and raga_ava == avarohanam:
            exact_matches.append(raga)
            continue

        raga_aro_set = set(raga_aro[1:-1])
        raga_ava_set = set(raga_ava[1:-1])

        if (
            user_aro_set == raga_aro_set
            and user_ava_set == raga_ava_set
        ):
            possible_matches.append(raga)

    return {
        "exact_count": len(exact_matches),
        "possible_count": len(possible_matches),
        "exact_matches": exact_matches,
        "possible_matches": possible_matches,
    }


@router.get("/{raga_name}")
def get_raga(
    raga_name: str,
    db: Session = Depends(get_db),
):
    """Return details for an individual Carnatic raga."""

    term = raga_name.casefold().strip()

    all_ragas = get_all_ragas(db)

    for raga in all_ragas:
        names = [
            raga["name"],
            *raga.get("aliases", []),
        ]

        if any(term == name.casefold() for name in names):
            return raga

    raise HTTPException(
        status_code=404,
        detail="Raga not found",
    )
