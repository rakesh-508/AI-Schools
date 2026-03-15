"""Teacher content & lesson routes."""

import uuid
import json
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.student import Teacher
from app.models.content import Content, FileType
from app.models.lesson import Lesson, LessonStatus
from app.schemas.lesson import (
    ContentResponse, GenerateLessonRequest, LessonResponse, UpdateLessonRequest,
)
from app.services.content_parser import extract_text_from_file
from app.services.file_upload import save_upload
from app.agents.graph import run_teacher_pipeline
from app.agents.nova_agent import parse_content_node
from app.utils.deps import require_role

import logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/teacher", tags=["Teacher"])


# ── Teacher Profile ──────────────────────────────────────

@router.get("/profile")
async def get_teacher_profile(
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Get current teacher's profile including assigned classes."""
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")
    return {
        "id": teacher.id,
        "subject": teacher.subject,
        "classes": teacher.classes or [],
    }


# ── Content Upload ──────────────────────────────────────

@router.post("/content/upload", response_model=ContentResponse)
async def upload_content(
    title: str = Form(...),
    subject: str = Form(...),
    grade: str = Form(...),
    file_type: str = Form(...),
    topic_text: str = Form(None),
    youtube_url: str = Form(None),
    file: UploadFile | None = File(None),
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    # Get teacher profile
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    file_path = None
    extracted_text = topic_text or ""

    if file:
        file_path = await save_upload(file, str(teacher.id))
        extracted_text = await extract_text_from_file(file_path, file_type)
    elif youtube_url:
        extracted_text = await extract_text_from_file(youtube_url, "youtube")

    # Save content record
    content = Content(
        teacher_id=teacher.id,
        title=title,
        file_path=file_path,
        file_type=FileType(file_type),
        extracted_text=extracted_text,
        subject=subject,
        grade=grade,
    )
    db.add(content)
    await db.flush()

    # Run NOVA agent for concept extraction (graceful — don't fail upload if LLM is unavailable)
    try:
        parse_result = await parse_content_node({
            "extracted_text": extracted_text,
            "subject": subject,
            "grade": grade,
        })
        content.concepts = parse_result.get("concepts", [])
    except Exception as e:
        logger.warning(f"AI concept extraction failed (content saved anyway): {e}")
        content.concepts = []

    return content


@router.get("/content", response_model=list[ContentResponse])
async def list_content(
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    result = await db.execute(
        select(Content).where(Content.teacher_id == teacher.id).order_by(Content.created_at.desc())
    )
    return result.scalars().all()


@router.get("/content/{content_id}", response_model=ContentResponse)
async def get_content(
    content_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Content).where(Content.id == content_id))
    content = result.scalar_one_or_none()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    return content


# ── Lesson Plans ────────────────────────────────────────

@router.post("/lessons/generate", response_model=LessonResponse)
async def generate_lesson(
    req: GenerateLessonRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    # Get content
    result = await db.execute(select(Content).where(Content.id == req.content_id))
    content = result.scalar_one_or_none()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")

    # Run the pipeline (parse + lesson generation)
    try:
        pipeline_result = await run_teacher_pipeline(
            extracted_text=content.extracted_text or "",
            subject=req.subject,
            grade=req.grade,
            content_id=str(content.id),
            teacher_id=str(teacher.id),
        )
    except Exception as e:
        logger.error(f"AI lesson generation failed: {e}")
        raise HTTPException(status_code=502, detail=f"AI service unavailable: {e}")

    lesson_data = pipeline_result.get("lesson", {})

    # Ensure Text columns get strings (LLM sometimes returns dicts)
    warmup = lesson_data.get("warmup_activity")
    if isinstance(warmup, dict):
        warmup = warmup.get("description") or warmup.get("name") or json.dumps(warmup)
    explanation = lesson_data.get("explanation")
    if isinstance(explanation, dict):
        explanation = explanation.get("content") or explanation.get("text") or json.dumps(explanation)

    lesson = Lesson(
        content_id=content.id,
        teacher_id=teacher.id,
        title=str(lesson_data.get("title", content.title)),
        subject=req.subject,
        grade=req.grade,
        objectives=lesson_data.get("objectives", []),
        warmup_activity=str(warmup) if warmup else None,
        explanation=str(explanation) if explanation else None,
        activities=lesson_data.get("activities", []),
        time_allocation=lesson_data.get("time_allocation", {}),
        differentiation=lesson_data.get("differentiation", {}),
        exit_ticket=lesson_data.get("exit_ticket", []),
        status=LessonStatus.GENERATED,
    )
    db.add(lesson)
    await db.flush()
    return lesson


@router.get("/lessons/{lesson_id}", response_model=LessonResponse)
async def get_lesson(
    lesson_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Lesson).where(Lesson.id == lesson_id))
    lesson = result.scalar_one_or_none()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@router.put("/lessons/{lesson_id}", response_model=LessonResponse)
async def update_lesson(
    lesson_id: uuid.UUID,
    req: UpdateLessonRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Lesson).where(Lesson.id == lesson_id))
    lesson = result.scalar_one_or_none()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    update_data = req.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(lesson, key, value)
    lesson.status = LessonStatus.EDITED
    return lesson
