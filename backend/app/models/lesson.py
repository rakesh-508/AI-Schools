import uuid
from datetime import datetime

from sqlalchemy import String, Text, ForeignKey, DateTime, func, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

import enum


class LessonStatus(str, enum.Enum):
    DRAFT = "draft"
    GENERATED = "generated"
    EDITED = "edited"
    FINALIZED = "finalized"


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    content_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("contents.id"))
    teacher_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teachers.id"))
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    subject: Mapped[str] = mapped_column(String(100))
    grade: Mapped[str] = mapped_column(String(10))
    objectives: Mapped[dict] = mapped_column(JSONB, default=list)
    warmup_activity: Mapped[str | None] = mapped_column(Text)
    explanation: Mapped[str | None] = mapped_column(Text)
    activities: Mapped[dict] = mapped_column(JSONB, default=list)
    time_allocation: Mapped[dict] = mapped_column(JSONB, default=dict)
    differentiation: Mapped[dict] = mapped_column(JSONB, default=dict)  # {weak:..., avg:..., advanced:...}
    exit_ticket: Mapped[dict] = mapped_column(JSONB, default=list)
    status: Mapped[LessonStatus] = mapped_column(SAEnum(LessonStatus), default=LessonStatus.DRAFT)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
