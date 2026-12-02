
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.research_deps import get_research_admin
from app.models.raga import Raga
from app.models.raga_variant import RagaVariant
from app.models.raga_source import RagaSource
from app.models.research_review import ResearchReview
from app.models.user import User

router = APIRouter()


@router.get("/dashboard")
def dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(get_research_admin),
):
    total = db.query(func.count(Raga.id)).filter(
        func.lower(Raga.category).like("%janya%")
    ).scalar() or 0

    assigned = db.query(func.count(Raga.id)).filter(
        func.lower(Raga.category).like("%janya%"),
        or_(
            Raga.parent_melakarta_number.isnot(None),
            func.jsonb_array_length(Raga.parent_melakarta_numbers) > 0,
        ),
    ).scalar() or 0

    return {
        "total_janya_ragas": total,
        "with_parent": assigned,
        "without_parent": total - assigned,
        "variants": db.query(func.count(RagaVariant.id)).scalar() or 0,
    }


@router.get("/queue")
def research_queue(
    q: str | None = Query(default=None, max_length=150),
    status: str = Query(default="pending"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_research_admin),
):
    query = db.query(Raga).filter(
        func.lower(Raga.category).like("%janya%")
    )

    if q:
        query = query.filter(
            or_(
                Raga.name.ilike(f"%{q}%"),
                Raga.aliases.cast(db.bind.dialect.type_descriptor(
                    Raga.aliases.type
                )).ilike(f"%{q}%"),
            )
        )

    if status == "pending":
        query = query.filter(
            Raga.parent_melakarta_number.is_(None),
            func.jsonb_array_length(Raga.parent_melakarta_numbers) == 0,
        )
    elif status == "assigned":
        query = query.filter(
            or_(
                Raga.parent_melakarta_number.isnot(None),
                func.jsonb_array_length(Raga.parent_melakarta_numbers) > 0,
            )
        )
    elif status != "all":
        raise HTTPException(400, "Status must be pending, assigned, or all.")

    total = query.count()

    records = (
        query.order_by(Raga.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "results": [
            {
                "id": r.id,
                "name": r.name,
                "aliases": r.aliases or [],
                "parent_melakarta_number": r.parent_melakarta_number,
                "parent_melakarta_numbers": r.parent_melakarta_numbers or [],
                "classification_status": r.classification_status,
                "scale_verified": r.scale_verified,
            }
            for r in records
        ],
    }


@router.get("/ragas/{raga_id}")
def raga_detail(
    raga_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_research_admin),
):
    raga = db.query(Raga).filter(Raga.id == raga_id).first()

    if not raga:
        raise HTTPException(404, "Raga not found.")

    variants = (
        db.query(RagaVariant)
        .filter(RagaVariant.raga_id == raga_id)
        .order_by(RagaVariant.variant_number.asc(), RagaVariant.id.asc())
        .all()
    )

    variant_data = []

    for variant in variants:
        source = (
            db.query(RagaSource)
            .filter(RagaSource.id == variant.source_id)
            .first()
            if variant.source_id else None
        )

        variant_data.append({
            "id": variant.id,
            "variant_number": variant.variant_number,
            "variant_label": variant.variant_label,
            "source_melakarta_number": variant.melakarta_number,
            "melakarta_source_name": variant.melakarta_source_name,
            "arohanam": variant.arohanam,
            "avarohanam": variant.avarohanam,
            "source_page": variant.source_page,
            "source_entry": variant.source_entry,
            "source_code": source.source_code if source else None,
            "source_title": source.title if source else None,
            "verification_status": variant.verification_status,
            "notes": variant.notes,
        })

    return {
        "id": raga.id,
        "name": raga.name,
        "aliases": raga.aliases or [],
        "category": raga.category,
        "parent_melakarta_number": raga.parent_melakarta_number,
        "parent_melakarta_numbers": raga.parent_melakarta_numbers or [],
        "commonly_associated_melakarta": raga.commonly_associated_melakarta,
        "classification_status": raga.classification_status,
        "scale_verified": raga.scale_verified,
        "variants": variant_data,
    }


@router.get("/ragas/{raga_id}/history")
def raga_history(
    raga_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_research_admin),
):
    if not db.query(Raga.id).filter(Raga.id == raga_id).first():
        raise HTTPException(404, "Raga not found.")

    reviews = (
        db.query(ResearchReview)
        .filter(ResearchReview.raga_id == raga_id)
        .order_by(ResearchReview.created_at.desc())
        .all()
    )

    return {
        "raga_id": raga_id,
        "reviews": [
            {
                "id": item.id,
                "reviewer_id": item.reviewer_id,
                "status": item.review_status,
                "previous_parents": item.previous_parent_numbers,
                "assigned_parents": item.assigned_parent_numbers,
                "evidence": item.evidence,
                "notes": item.notes,
                "created_at": item.created_at,
            }
            for item in reviews
        ],
    }
