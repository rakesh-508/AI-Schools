import uuid
from datetime import datetime

from sqlalchemy import Float, ForeignKey, DateTime, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class LearningDNA(Base):
    __tablename__ = "learning_dna"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("students.id"), unique=True)
    learning_style: Mapped[str | None] = mapped_column()  # visual, auditory, kinesthetic
    strengths: Mapped[dict] = mapped_column(JSONB, default=list)  # ["algebra", "photosynthesis"]
    weaknesses: Mapped[dict] = mapped_column(JSONB, default=list)  # ["fractions", "grammar"]
    topic_mastery: Mapped[dict] = mapped_column(JSONB, default=dict)  # {"photosynthesis": 0.92, "fractions": 0.45}
    engagement_score: Mapped[float] = mapped_column(Float, default=0.5)
    preferred_format: Mapped[str | None] = mapped_column()  # video, story, diagram, audio
    flow_state_data: Mapped[dict | None] = mapped_column(JSONB)  # response times, hesitation patterns
    career_interests: Mapped[dict] = mapped_column(JSONB, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
