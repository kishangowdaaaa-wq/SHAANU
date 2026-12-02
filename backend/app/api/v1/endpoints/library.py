from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.library_item import LibraryItem
from app.schemas.library import (
    LibraryItemCreate,
    LibraryItemUpdate,
    LibraryItemResponse,
)

router = APIRouter()


@router.post(
    "/",
    response_model=LibraryItemResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_library_item(
    data: LibraryItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = LibraryItem(
        user_id=current_user.id,
        **data.model_dump(),
    )

    db.add(item)
    db.commit()
    db.refresh(item)

    return item


@router.get(
    "/",
    response_model=list[LibraryItemResponse],
)
def get_library_items(
    item_type: str | None = None,
    search: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(LibraryItem).filter(
        LibraryItem.user_id == current_user.id
    )

    if item_type:
        query = query.filter(LibraryItem.item_type == item_type)

    if search:
        query = query.filter(
            LibraryItem.title.ilike(f"%{search}%")
            | LibraryItem.raga.ilike(f"%{search}%")
            | LibraryItem.artist.ilike(f"%{search}%")
        )

    return query.order_by(LibraryItem.created_at.desc()).all()


@router.put(
    "/{item_id}",
    response_model=LibraryItemResponse,
)
def update_library_item(
    item_id: int,
    data: LibraryItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(LibraryItem)
        .filter(
            LibraryItem.id == item_id,
            LibraryItem.user_id == current_user.id,
        )
        .first()
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Library item not found.",
        )

    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(item, key, value)

    db.commit()
    db.refresh(item)

    return item


@router.delete(
    "/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_library_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(LibraryItem)
        .filter(
            LibraryItem.id == item_id,
            LibraryItem.user_id == current_user.id,
        )
        .first()
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Library item not found.",
        )

    db.delete(item)
    db.commit()