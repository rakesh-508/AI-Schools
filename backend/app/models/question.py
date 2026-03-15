import uuid
from datetime import datetime

from sqlalchemy import String, Text, Integer, Boolean, ForeignKey, DateTime, func, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

import enum


class QuestionType(str, enum.Enum):
    MCQ = "mcq"
    SHORT_ANSWER = "short_answer"
    LONG_ANSWER = "long_answer"
    TRUE_FALSE = "true_false"
    FILL_BLANK = "fill_blank"


class Difficulty(str, enum.Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class BloomLevel(str, enum.Enum):
    REMEMBER = "remember"
    UNDERSTAND = "understand"
    APPLY = "apply"
    ANALYZE = "analyze"
    EVALUATE = "evaluate"
    CREATE = "create"


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    content_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("contents.id"))
    type: Mapped[QuestionType] = mapped_column(SAEnum(QuestionType), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[dict | None] = mapped_column(JSONB)  # for MCQ: ["A) ...", "B) ...", ...]
    correct_answer: Mapped[str] = mapped_column(Text, nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text)
    difficulty: Mapped[Difficulty] = mapped_column(SAEnum(Difficulty), nullable=False)
    marks: Mapped[int] = mapped_column(Integer, nullable=False)
    bloom_level: Mapped[BloomLevel] = mapped_column(SAEnum(BloomLevel), default=BloomLevel.REMEMBER)
    topic: Mapped[str] = mapped_column(String(255))
    ai_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verification_log: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PaperStatus(str, enum.Enum):
    DRAFT = "draft"
    VERIFIED = "verified"
    PUBLISHED = "published"
    ASSIGNED = "assigned"


class QuestionPaper(Base):
    __tablename__ = "question_papers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teachers.id"))
    content_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("contents.id"))
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    subject: Mapped[str] = mapped_column(String(100))
    grade: Mapped[str] = mapped_column(String(10))
    total_marks: Mapped[int] = mapped_column(Integer, nullable=False)
    time_limit_min: Mapped[int] = mapped_column(Integer, nullable=False)
    difficulty_ratio: Mapped[dict] = mapped_column(JSONB, default=dict)  # {"easy": 30, "medium": 50, "hard": 20}
    question_ids: Mapped[dict] = mapped_column(JSONB, default=list)  # ordered list of question UUIDs
    verification_summary: Mapped[dict | None] = mapped_column(JSONB)
    status: Mapped[PaperStatus] = mapped_column(SAEnum(PaperStatus), default=PaperStatus.DRAFT)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
