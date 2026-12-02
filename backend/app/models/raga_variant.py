
from sqlalchemy import (
    Boolean,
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


class RagaVariant(Base):
    __tablename__ = "raga_variants"

    id = Column(Integer, primary_key=True, index=True)

    raga_id = Column(
        Integer,
        ForeignKey("ragas.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    variant_number = Column(Integer, nullable=True)
    variant_label = Column(String(200), nullable=True)

    melakarta_number = Column(Integer, nullable=True, index=True)
    melakarta_source_name = Column(String(150), nullable=True)

    arohanam = Column(Text, nullable=False, default="")
    avarohanam = Column(Text, nullable=False, default="")

    extraction_metadata = Column(
        JSONB,
        nullable=False,
        default=dict,
    )

    source_id = Column(
        Integer,
        ForeignKey("raga_sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    source_page = Column(String(50), nullable=True)
    source_entry = Column(String(200), nullable=True)

    verification_status = Column(
        String(50),
        nullable=False,
        default="unverified",
        index=True,
    )

    is_primary = Column(Boolean, nullable=False, default=False)
    notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
