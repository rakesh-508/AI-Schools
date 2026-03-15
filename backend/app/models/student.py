import uuid
from datetime import datetime

from sqlalchemy import String, Integer, ForeignKey, DateTime, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Student(Base):
    __tablename__ = "students"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True)
    grade: Mapped[str] = mapped_column(String(10), nullable=False)  # e.g., "7", "8"
    section: Mapped[str] = mapped_column(String(10), nullable=False)  # e.g., "A", "B"
    xp_points: Mapped[int] = mapped_column(Integer, default=0)
    titles: Mapped[dict] = mapped_column(JSONB, default=list)  # earned titles
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Teacher(Base):
    __tablename__ = "teachers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True)
    subject: Mapped[str] = mapped_column(String(100), nullable=False)
    classes: Mapped[dict] = mapped_column(JSONB, default=list)  # ["7A", "7B", "8A"]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
