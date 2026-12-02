from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


LibraryItemType = Literal[
    "raga",
    "composition",
    "learning_resource",
    "other",
]


class LibraryItemCreate(BaseModel):
    item_type: LibraryItemType
    title: str = Field(min_length=1, max_length=200)
    raga: str | None = Field(default=None, max_length=100)
    artist: str | None = Field(default=None, max_length=150)
    resource_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = None


class LibraryItemUpdate(BaseModel):
    item_type: LibraryItemType | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    raga: str | None = Field(default=None, max_length=100)
    artist: str | None = Field(default=None, max_length=150)
    resource_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = None


class LibraryItemResponse(BaseModel):
    id: int
    item_type: str
    title: str
    raga: str | None
    artist: str | None
    resource_url: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)