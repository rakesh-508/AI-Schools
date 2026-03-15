from pydantic import BaseModel
import uuid
from datetime import datetime


# --- Content ---
class ContentUploadRequest(BaseModel):
    title: str
    subject: str
    grade: str
    file_type: str  # pdf, docx, pptx, youtube, text
    topic_text: str | None = None  # if teacher just types a topic
    youtube_url: str | None = None


class ContentResponse(BaseModel):
    id: uuid.UUID
    title: str
    file_type: str
    subject: str
    grade: str
    concepts: list[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Lesson ---
class GenerateLessonRequest(BaseModel):
    content_id: uuid.UUID
    grade: str
    subject: str
    duration_minutes: int = 45


class LessonResponse(BaseModel):
    id: uuid.UUID
    title: str
    subject: str
    grade: str
    objectives: list[str]
    warmup_activity: str | None
    explanation: str | None
    activities: list[dict]
    time_allocation: dict
    differentiation: dict
    exit_ticket: list[dict]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UpdateLessonRequest(BaseModel):
    title: str | None = None
    objectives: list[str] | None = None
    warmup_activity: str | None = None
    explanation: str | None = None
    activities: list[dict] | None = None
    time_allocation: dict | None = None
    differentiation: dict | None = None
    exit_ticket: list[dict] | None = None
