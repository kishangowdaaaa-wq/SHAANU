from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.practice_session import PracticeSession
from app.schemas.practice import (
    PracticeSessionCreate,
    PracticeSessionUpdate,
    PracticeSessionResponse,
)

router = APIRouter()


@router.post(
    "/",
    response_model=PracticeSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_practice_session(
    data: PracticeSessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = PracticeSession(
        user_id=current_user.id,
        **data.model_dump(),
    )

    db.add(session)
    db.commit()
    db.refresh(session)

    return session


@router.get(
    "/",
    response_model=list[PracticeSessionResponse],
)
def get_practice_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(PracticeSession)
        .filter(PracticeSession.user_id == current_user.id)
        .order_by(
            PracticeSession.practice_date.desc(),
            PracticeSession.start_time.desc(),
        )
        .all()
    )


@router.get(
    "/{session_id}",
    response_model=PracticeSessionResponse,
)
def get_practice_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(PracticeSession)
        .filter(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Practice session not found.",
        )

    return session


@router.put(
    "/{session_id}",
    response_model=PracticeSessionResponse,
)
def update_practice_session(
    session_id: int,
    data: PracticeSessionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(PracticeSession)
        .filter(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Practice session not found.",
        )

    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(session, key, value)

    db.commit()
    db.refresh(session)

    return session


@router.patch(
    "/{session_id}/complete",
    response_model=PracticeSessionResponse,
)
def complete_practice_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(PracticeSession)
        .filter(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Practice session not found.",
        )

    session.completed = True

    db.commit()
    db.refresh(session)

    return session


@router.delete(
    "/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_practice_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(PracticeSession)
        .filter(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Practice session not found.",
        )

    db.delete(session)
    db.commit()