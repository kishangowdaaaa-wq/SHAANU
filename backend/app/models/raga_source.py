from sqlalchemy import Column, DateTime, Integer, String, Text, func

from app.database.base import Base


class RagaSource(Base):
    __tablename__ = "raga_sources"

    id = Column(Integer, primary_key=True, index=True)
    source_code = Column(String(30), nullable=False, unique=True, index=True)
    title = Column(String(500), nullable=False)
    author = Column(String(300), nullable=True)
    publisher = Column(String(300), nullable=True)
    publication_year = Column(Integer, nullable=True)
    edition = Column(String(200), nullable=True)
    isbn = Column(String(30), nullable=True)
    source_type = Column(String(80), nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )