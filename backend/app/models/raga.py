
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.database.base import Base


class Raga(Base):
    """Stores Carnatic raga reference data."""

    __tablename__ = "ragas"

    __table_args__ = (
        UniqueConstraint(
            "melakarta_number",
            name="uq_ragas_melakarta_number",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False, unique=True, index=True)
    aliases = Column(JSONB, nullable=False, default=list)

    category = Column(String(50), nullable=False, index=True)

    melakarta_number = Column(Integer, nullable=True, index=True)
    chakra = Column(String(50), nullable=True)

    arohanam = Column(Text, nullable=False, default="")
    avarohanam = Column(Text, nullable=False, default="")

    parent_melakarta_number = Column(Integer, nullable=True)
    parent_melakarta_numbers = Column(JSONB, nullable=False, default=list)
    commonly_associated_melakarta = Column(Integer, nullable=True)

    classification_status = Column(String(80), nullable=True)
    scale_verified = Column(Boolean, nullable=False, default=False)

    source = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
