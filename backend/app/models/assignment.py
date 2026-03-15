import uuid
from datetime import datetime

from sqlalchemy import String, Integer, Boolean, ForeignKey, DateTime, func, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

import enum


class AssignmentStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    ACTIVE = "active"
    CLOSED = "closed"


class Assignment(Base):
    __tablename__ = "assignments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(300), nullable=False, default="Untitled Test")
    paper_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("question_papers.id"))
    teacher_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teachers.id"))
    class_ids: Mapped[dict] = mapped_column(JSONB, default=list)  # ["7A", "7B"]
    deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_timed: Mapped[bool] = mapped_column(Boolean, default=True)
    time_limit_min: Mapped[int] = mapped_column(Integer, default=60)
    is_graded: Mapped[bool] = mapped_column(Boolean, default=True)
    show_answers_after: Mapped[bool] = mapped_column(Boolean, default=True)
    randomize_questions: Mapped[bool] = mapped_column(Boolean, default=True)
    randomize_options: Mapped[bool] = mapped_column(Boolean, default=True)
    allow_reattempt: Mapped[bool] = mapped_column(Boolean, default=False)
    reattempt_class_ids: Mapped[dict] = mapped_column(JSONB, default=list)       # ["7A"] — classes allowed to re-attempt
    reattempt_student_ids: Mapped[dict] = mapped_column(JSONB, default=list)     # ["<student_id>"] — specific students allowed
    adaptive_settings: Mapped[dict | None] = mapped_column(JSONB)  # extra time, easier versions
    cached_insights: Mapped[dict | None] = mapped_column(JSONB)  # cached AI insights & reteach recommendations
    status: Mapped[AssignmentStatus] = mapped_column(SAEnum(AssignmentStatus), default=AssignmentStatus.SCHEDULED)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class SubmissionStatus(str, enum.Enum):
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    GRADED = "graded"


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("assignments.id"))
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("students.id"))
    answers: Mapped[dict] = mapped_column(JSONB, default=dict)  # {question_id: "student answer"}
    score: Mapped[int | None] = mapped_column(Integer)
    total_marks: Mapped[int | None] = mapped_column(Integer)
    percentage: Mapped[int | None] = mapped_column(Integer)
    ai_feedback: Mapped[dict | None] = mapped_column(JSONB)  # {question_id: {score, feedback, ...}}
    time_taken_min: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[SubmissionStatus] = mapped_column(SAEnum(SubmissionStatus), default=SubmissionStatus.IN_PROGRESS)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    graded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
