from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict, Field


class PracticeSessionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    practice_date: date
    start_time: time | None = None
    duration_minutes: int = Field(default=30, ge=5, le=600)
    focus_area: str = Field(
        default="General Practice",
        max_length=100,
    )
    raga: str | None = Field(default=None, max_length=100)
    notes: str | None = None


class PracticeSessionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=150)
    practice_date: date | None = None
    start_time: time | None = None
    duration_minutes: int | None = Field(default=None, ge=5, le=600)
    focus_area: str | None = Field(default=None, max_length=100)
    raga: str | None = Field(default=None, max_length=100)
    notes: str | None = None
    completed: bool | None = None


class PracticeSessionResponse(BaseModel):
    id: int
    title: str
    practice_date: date
    start_time: time | None
    duration_minutes: int
    focus_area: str
    raga: str | None
    notes: str | None
    completed: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)