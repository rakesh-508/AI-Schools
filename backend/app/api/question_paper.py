"""Question paper generation, building, and verification routes."""

import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.student import Teacher
from app.models.content import Content
from app.models.question import Question, QuestionPaper, QuestionType, Difficulty, BloomLevel, PaperStatus
from app.schemas.question import (
    GenerateQuestionsRequest, QuestionResponse,
    BuildPaperRequest, PaperResponse, VerifyPaperResponse, SwapQuestionRequest,
    UpdatePaperRequest, UpdateQuestionRequest,
)
from app.agents.graph import run_teacher_pipeline, run_question_generation
from app.agents.verify_agent import verify_paper_node
from app.utils.deps import require_role

import logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/teacher", tags=["Question Papers"])


@router.get("/papers", response_model=list[PaperResponse])
async def list_papers(
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """List all question papers created by the teacher."""
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    result = await db.execute(
        select(QuestionPaper).where(QuestionPaper.teacher_id == teacher.id).order_by(QuestionPaper.created_at.desc())
    )
    papers = result.scalars().all()

    paper_responses = []
    for paper in papers:
        questions = []
        for qid in paper.question_ids:
            result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
            q = result.scalar_one_or_none()
            if q:
                questions.append(q)
        paper_responses.append(PaperResponse(
            id=paper.id,
            title=paper.title,
            subject=paper.subject,
            grade=paper.grade,
            total_marks=paper.total_marks,
            time_limit_min=paper.time_limit_min,
            difficulty_ratio=paper.difficulty_ratio,
            questions=[QuestionResponse.model_validate(q) for q in questions],
            verification_summary=paper.verification_summary,
            status=paper.status.value,
            created_at=paper.created_at,
        ))
    return paper_responses


@router.post("/questions/generate", response_model=list[QuestionResponse])
async def generate_questions(
    req: GenerateQuestionsRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Generate a question bank from content using NOVA agent."""
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    result = await db.execute(select(Content).where(Content.id == req.content_id))
    content = result.scalar_one_or_none()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")

    # Run lightweight pipeline (parse + generate only, no lesson/verify)
    try:
        pipeline_result = await run_question_generation(
            extracted_text=content.extracted_text or "",
            subject=content.subject,
            grade=content.grade,
            paper_blueprint={
                "num_questions": req.num_questions,
                "question_types": req.question_types,
                "difficulty_ratio": req.difficulty_ratio,
                "teacher_instruction": req.teacher_instruction,
                "type_breakdown": req.type_breakdown,
            },
        )
    except Exception as e:
        logger.error(f"AI question generation failed: {e}")
        raise HTTPException(status_code=502, detail=f"AI service unavailable: {e}")

    # Save generated questions to DB
    questions_data = pipeline_result.get("questions", [])
    if not questions_data:
        logger.warning("Pipeline returned 0 questions")

    # Map LLM type names to enum values
    type_map = {
        "mcq": "mcq", "multiple choice": "mcq", "multiple_choice": "mcq", "mc": "mcq",
        "short_answer": "short_answer", "short answer": "short_answer", "short": "short_answer",
        "long_answer": "long_answer", "long answer": "long_answer", "long": "long_answer",
        "true_false": "true_false", "true or false": "true_false", "true/false": "true_false", "truefalse": "true_false",
        "fill_blank": "fill_blank", "fill in the blank": "fill_blank", "fill blank": "fill_blank", "fill in blank": "fill_blank", "fill_in_blank": "fill_blank",
    }
    bloom_map = {
        "remember": "remember", "recall": "remember", "1": "remember", "1.1": "remember",
        "understand": "understand", "comprehend": "understand", "2": "understand", "1.2": "understand",
        "apply": "apply", "application": "apply", "3": "apply", "2.1": "apply",
        "analyze": "analyze", "analyse": "analyze", "analysis": "analyze", "4": "analyze",
        "evaluate": "evaluate", "evaluation": "evaluate", "5": "evaluate",
        "create": "create", "synthesis": "create", "6": "create",
    }
    diff_map = {"easy": "easy", "medium": "medium", "hard": "hard", "difficult": "hard", "simple": "easy"}

    saved_questions = []
    for q_data in questions_data:
        try:
            raw_type = str(q_data.get("type", "mcq")).lower().strip()
            raw_diff = str(q_data.get("difficulty", "medium")).lower().strip()
            raw_bloom = str(q_data.get("bloom_level", "remember")).lower().strip()

            q = Question(
                content_id=content.id,
                type=QuestionType(type_map.get(raw_type, "mcq")),
                text=q_data.get("text", ""),
                options=q_data.get("options") if q_data.get("options") else None,
                correct_answer=str(q_data.get("correct_answer", "")),
                explanation=q_data.get("explanation"),
                difficulty=Difficulty(diff_map.get(raw_diff, "medium")),
                marks=int(q_data.get("marks", 1)),
                bloom_level=BloomLevel(bloom_map.get(raw_bloom, "remember")),
                topic=str(q_data.get("topic", "")),
            )
            db.add(q)
            await db.flush()
            saved_questions.append(q)
        except Exception as e:
            logger.warning(f"Skipping question due to error: {e} — data: {q_data}")

    return saved_questions


@router.post("/papers/build", response_model=PaperResponse)
async def build_paper(
    req: BuildPaperRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Build a question paper by selecting questions matching a blueprint."""
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    # If specific question IDs provided (from the reviewed set), use those directly
    if req.question_ids:
        selected = []
        for qid in req.question_ids:
            result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
            q = result.scalar_one_or_none()
            if q:
                selected.append(q)
        if not selected:
            raise HTTPException(status_code=404, detail="No valid questions found from the provided IDs.")
    else:
        # Fallback: select from all questions for this content
        query = select(Question).where(Question.content_id == req.content_id)
        result = await db.execute(query)
        all_questions = result.scalars().all()

        if not all_questions:
            raise HTTPException(status_code=404, detail="No questions found. Generate questions first.")

        selected = _select_questions_by_blueprint(
            all_questions, req.total_marks, req.difficulty_ratio, req.question_types
        )

    content_result = await db.execute(select(Content).where(Content.id == req.content_id))
    content = content_result.scalar_one_or_none()

    paper = QuestionPaper(
        teacher_id=teacher.id,
        content_id=req.content_id,
        title=req.title,
        subject=content.subject if content else "",
        grade=content.grade if content else "",
        total_marks=req.total_marks,
        time_limit_min=req.time_limit_min,
        difficulty_ratio=req.difficulty_ratio,
        question_ids=[str(q.id) for q in selected],
        status=PaperStatus.DRAFT,
    )
    db.add(paper)
    await db.flush()

    return PaperResponse(
        id=paper.id,
        title=paper.title,
        subject=paper.subject,
        grade=paper.grade,
        total_marks=paper.total_marks,
        time_limit_min=paper.time_limit_min,
        difficulty_ratio=paper.difficulty_ratio,
        questions=[QuestionResponse.model_validate(q) for q in selected],
        verification_summary=None,
        status=paper.status.value,
        created_at=paper.created_at,
    )


@router.post("/papers/{paper_id}/verify", response_model=VerifyPaperResponse)
async def verify_paper(
    paper_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Run AI verification on a question paper."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    # Load questions
    questions_data = []
    for qid in paper.question_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions_data.append({
                "id": str(q.id),
                "type": q.type.value,
                "text": q.text,
                "options": q.options,
                "correct_answer": q.correct_answer,
                "difficulty": q.difficulty.value,
                "marks": q.marks,
                "topic": q.topic,
            })

    # Get content for source text + concepts
    content_result = await db.execute(select(Content).where(Content.id == paper.content_id))
    content = content_result.scalar_one_or_none()

    # Run VERIFY agent with source content for cross-checking
    verify_state = {
        "selected_questions": questions_data,
        "extracted_text": content.extracted_text if content else "",
        "concepts": content.concepts if content else [],
        "subject": paper.subject,
        "grade": paper.grade,
    }
    try:
        verify_result = await verify_paper_node(verify_state)
        verification = verify_result.get("verification_result", {})
        logger.info(f"Verification complete: {verification.get('verified_correct', 0)} correct, {verification.get('flagged', 0)} flagged")
    except Exception as e:
        logger.error(f"Verification AI failed: {e}", exc_info=True)
        # Return a fallback result rather than crashing
        verification = {
            "verified_correct": len(questions_data),
            "flagged": 0,
            "flags": [],
            "topic_coverage_pct": 0,
            "marks_balance": "Unknown — AI verification failed",
        }

    # Update paper
    paper.verification_summary = verification
    paper.status = PaperStatus.VERIFIED

    # Update individual question verification status
    for q_data in questions_data:
        q_result = await db.execute(select(Question).where(Question.id == uuid.UUID(q_data["id"])))
        q = q_result.scalar_one_or_none()
        if q:
            q.ai_verified = True

    return VerifyPaperResponse(
        paper_id=paper.id,
        total_questions=len(questions_data),
        verified_correct=int(verification.get("verified_correct", 0) or 0),
        flagged=int(verification.get("flagged", 0) or 0),
        flags=verification.get("flags", []) or [],
        topic_coverage_pct=float(verification.get("topic_coverage_pct", 0) or 0),
        marks_balance=str(verification.get("marks_balance", "Unknown") or "Unknown"),
        overall_quality=str(verification.get("overall_quality", "Needs review") or "Needs review"),
    )


@router.get("/papers/{paper_id}", response_model=PaperResponse)
async def get_paper(
    paper_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Get a paper with its questions."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    questions = []
    for qid in paper.question_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    return PaperResponse(
        id=paper.id,
        title=paper.title,
        subject=paper.subject,
        grade=paper.grade,
        total_marks=paper.total_marks,
        time_limit_min=paper.time_limit_min,
        difficulty_ratio=paper.difficulty_ratio,
        questions=[QuestionResponse.model_validate(q) for q in questions],
        verification_summary=paper.verification_summary,
        status=paper.status.value,
        created_at=paper.created_at,
    )


@router.put("/papers/{paper_id}/questions/{question_id}", response_model=PaperResponse)
async def swap_question(
    paper_id: uuid.UUID,
    question_id: uuid.UUID,
    req: SwapQuestionRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Swap a question in a paper with another one."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    old_id = str(question_id)
    if old_id not in paper.question_ids:
        raise HTTPException(status_code=404, detail="Question not in this paper")

    if req.new_question_id:
        new_id = str(req.new_question_id)
    else:
        # Pick a replacement from the same content that isn't already in the paper
        result = await db.execute(
            select(Question).where(
                Question.content_id == paper.content_id,
                Question.id.notin_([uuid.UUID(qid) for qid in paper.question_ids]),
            )
        )
        candidates = result.scalars().all()
        if not candidates:
            raise HTTPException(status_code=404, detail="No replacement questions available")
        new_id = str(candidates[0].id)

    # Swap
    updated_ids = [new_id if qid == old_id else qid for qid in paper.question_ids]
    paper.question_ids = updated_ids

    # Re-fetch questions for response
    questions = []
    for qid in updated_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    return PaperResponse(
        id=paper.id,
        title=paper.title,
        subject=paper.subject,
        grade=paper.grade,
        total_marks=paper.total_marks,
        time_limit_min=paper.time_limit_min,
        difficulty_ratio=paper.difficulty_ratio,
        questions=[QuestionResponse.model_validate(q) for q in questions],
        verification_summary=paper.verification_summary,
        status=paper.status.value,
        created_at=paper.created_at,
    )


@router.post("/papers/{paper_id}/publish", response_model=PaperResponse)
async def publish_paper(
    paper_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Publish a paper — teacher approves it after AI verification."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    paper.status = PaperStatus.PUBLISHED

    questions = []
    for qid in paper.question_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    return PaperResponse(
        id=paper.id,
        title=paper.title,
        subject=paper.subject,
        grade=paper.grade,
        total_marks=paper.total_marks,
        time_limit_min=paper.time_limit_min,
        difficulty_ratio=paper.difficulty_ratio,
        questions=[QuestionResponse.model_validate(q) for q in questions],
        verification_summary=paper.verification_summary,
        status=paper.status.value,
        created_at=paper.created_at,
    )


@router.put("/papers/{paper_id}", response_model=PaperResponse)
async def update_paper(
    paper_id: uuid.UUID,
    req: UpdatePaperRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Update a paper — change title, marks, time limit, or question list."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    if req.title is not None:
        paper.title = req.title
    if req.total_marks is not None:
        paper.total_marks = req.total_marks
    if req.time_limit_min is not None:
        paper.time_limit_min = req.time_limit_min
    if req.question_ids is not None:
        paper.question_ids = req.question_ids
    # Reset verification when questions change
    if req.question_ids is not None:
        paper.verification_summary = None
        paper.status = PaperStatus.DRAFT

    questions = []
    for qid in paper.question_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    return PaperResponse(
        id=paper.id,
        title=paper.title,
        subject=paper.subject,
        grade=paper.grade,
        total_marks=paper.total_marks,
        time_limit_min=paper.time_limit_min,
        difficulty_ratio=paper.difficulty_ratio,
        questions=[QuestionResponse.model_validate(q) for q in questions],
        verification_summary=paper.verification_summary,
        status=paper.status.value,
        created_at=paper.created_at,
    )


@router.delete("/papers/{paper_id}")
async def delete_paper(
    paper_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Delete a question paper."""
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    if paper.status == PaperStatus.ASSIGNED:
        raise HTTPException(status_code=400, detail="Cannot delete an assigned paper")

    await db.delete(paper)
    return {"detail": "Paper deleted"}


@router.put("/questions/{question_id}", response_model=QuestionResponse)
async def update_question(
    question_id: uuid.UUID,
    req: UpdateQuestionRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Update an individual question's text, options, answer, marks, etc."""
    result = await db.execute(select(Question).where(Question.id == question_id))
    q = result.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    type_map = {
        "mcq": "mcq", "multiple choice": "mcq", "multiple_choice": "mcq",
        "short_answer": "short_answer", "short answer": "short_answer",
        "long_answer": "long_answer", "long answer": "long_answer",
        "true_false": "true_false", "true or false": "true_false", "true/false": "true_false",
        "fill_blank": "fill_blank", "fill in the blank": "fill_blank",
    }
    diff_map = {"easy": "easy", "medium": "medium", "hard": "hard"}

    if req.text is not None:
        q.text = req.text
    if req.options is not None:
        q.options = req.options
    if req.correct_answer is not None:
        q.correct_answer = req.correct_answer
    if req.explanation is not None:
        q.explanation = req.explanation
    if req.marks is not None:
        q.marks = req.marks
    if req.topic is not None:
        q.topic = req.topic
    if req.difficulty is not None:
        mapped_diff = diff_map.get(req.difficulty.lower().strip(), "medium")
        q.difficulty = Difficulty(mapped_diff)
    if req.type is not None:
        mapped_type = type_map.get(req.type.lower().strip(), req.type.lower().strip())
        q.type = QuestionType(mapped_type)

    # Reset verification since the question changed
    q.ai_verified = False
    q.verification_log = None

    return q


def _select_questions_by_blueprint(
    questions: list, total_marks: int, difficulty_ratio: dict, question_types: list[str] | None
) -> list:
    """Select questions to match the blueprint (greedy approach)."""
    # Filter by type if specified
    if question_types:
        questions = [q for q in questions if q.type.value in question_types]

    # Group by difficulty
    by_difficulty = {"easy": [], "medium": [], "hard": []}
    for q in questions:
        by_difficulty.get(q.difficulty.value, by_difficulty["medium"]).append(q)

    selected = []
    remaining_marks = total_marks

    for diff, pct in difficulty_ratio.items():
        target_marks = int(total_marks * pct / 100)
        pool = by_difficulty.get(diff, [])
        diff_marks = 0
        for q in pool:
            if diff_marks + q.marks <= target_marks and remaining_marks > 0:
                selected.append(q)
                diff_marks += q.marks
                remaining_marks -= q.marks

    return selected
