
from datetime import datetime

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.database.base import Base


class ResearchReview(Base):
    """Audit history for Janaka verification decisions."""

    __tablename__ = "research_reviews"

    id = Column(Integer, primary_key=True, index=True)

    raga_id = Column(
        Integer,
        ForeignKey("ragas.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    reviewer_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    review_status = Column(
        String(40),
        nullable=False,
        index=True,
    )

    previous_parent_numbers = Column(
        JSONB,
        nullable=False,
        default=list,
    )

    assigned_parent_numbers = Column(
        JSONB,
        nullable=False,
        default=list,
    )

    evidence = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
