"""Dashboard routes — analytics, insights, and parent briefing."""

import uuid
import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

from app.database import get_db
from app.models.user import User
from app.models.student import Teacher, Student
from app.models.assignment import Assignment, Submission, SubmissionStatus
from app.models.question import QuestionPaper, Question
from app.models.learning_dna import LearningDNA
from app.schemas.dashboard import (
    DashboardResponse, DashboardMetrics, StudentScore, QuestionAnalysis,
    LearningDNAResponse, ParentDailyBrief, StudentBasic,
)
from app.agents.insight_agent import generate_dashboard_insights, generate_parent_brief
from app.utils.deps import require_role

router = APIRouter(tags=["Dashboard"])


@router.get("/teacher/dashboard/{assignment_id}", response_model=DashboardResponse)
async def get_dashboard(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Full analytics dashboard for an assignment."""
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Get all submissions
    result = await db.execute(
        select(Submission).where(
            Submission.assignment_id == assignment_id,
            Submission.status == SubmissionStatus.GRADED,
        )
    )
    submissions = result.scalars().all()

    # Get paper questions
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
    paper = result.scalar_one_or_none()

    questions = []
    for qid in (paper.question_ids if paper else []):
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    # Calculate metrics
    # Count actual students in the assigned classes
    all_students_result = await db.execute(select(Student))
    all_students = all_students_result.scalars().all()
    target_students = [
        s for s in all_students
        if f"{s.grade}{s.section}" in (assignment.class_ids or [])
    ]
    total_students = max(len(target_students), len(submissions))
    scores = [s.percentage or 0 for s in submissions]
    class_avg = sum(scores) / len(scores) if scores else 0
    need_help = sum(1 for s in scores if s < 50)
    times = [s.time_taken_min for s in submissions if s.time_taken_min]
    avg_time = sum(times) / len(times) if times else 0

    # Build student scores
    submitted_student_ids = set()
    student_scores = []
    for sub in submissions:
        result = await db.execute(select(Student).where(Student.id == sub.student_id))
        student = result.scalar_one_or_none()
        result = await db.execute(select(User).where(User.id == student.user_id)) if student else None
        student_user = result.scalar_one_or_none() if result else None
        name = student_user.full_name if student_user else "Unknown"

        if student:
            submitted_student_ids.add(student.id)

        pct = sub.percentage or 0
        if pct >= 90:
            status = "Excellent"
        elif pct >= 70:
            status = "Good"
        elif pct >= 50:
            status = "Needs revision"
        else:
            status = "Needs support"

        student_scores.append(StudentScore(
            student_id=sub.student_id,
            student_name=name,
            initials="".join(w[0].upper() for w in name.split()[:2]),
            score=sub.score or 0,
            total_marks=sub.total_marks or 0,
            percentage=pct,
            status=status,
            time_taken_min=sub.time_taken_min,
        ))

    # Question-wise analysis
    question_analysis = []
    for i, q in enumerate(questions):
        correct_count = 0
        for sub in submissions:
            fb_data = sub.ai_feedback or {}
            # Handle both dict and list formats
            if isinstance(fb_data, list):
                feedback = next((f for f in fb_data if f.get("question_id") == str(q.id)), {})
            else:
                feedback = fb_data.get(str(q.id), {})
            if feedback.get("score", 0) == q.marks:
                correct_count += 1
        correct_pct = (correct_count / len(submissions) * 100) if submissions else 0
        q_status = "well_understood" if correct_pct >= 70 else ("needs_practice" if correct_pct >= 50 else "needs_reteaching")
        question_analysis.append(QuestionAnalysis(
            question_id=q.id,
            question_num=i + 1,
            question_text=q.text[:100],
            correct_pct=round(correct_pct, 1),
            status=q_status,
        ))

    # Build not-submitted students list
    not_submitted_students = []
    for s in target_students:
        if s.id not in submitted_student_ids:
            result = await db.execute(select(User).where(User.id == s.user_id))
            s_user = result.scalar_one_or_none()
            s_name = s_user.full_name if s_user else "Unknown"
            not_submitted_students.append(StudentBasic(
                student_id=s.id,
                student_name=s_name,
                initials="".join(w[0].upper() for w in s_name.split()[:2]),
                class_id=f"{s.grade}{s.section}",
            ))

    # Use cached insights if available, otherwise return empty
    cached = assignment.cached_insights or {}
    cached_insights = cached.get("insights", [])
    cached_reteach = cached.get("reteach_recommendations", [])

    top_scorer = max(student_scores, key=lambda s: s.percentage) if student_scores else None

    return DashboardResponse(
        assignment_id=assignment_id,
        metrics=DashboardMetrics(
            class_average=round(class_avg, 1),
            total_submitted=len(submissions),
            total_students=total_students,
            pending=total_students - len(submissions),
            top_score=top_scorer.percentage if top_scorer else 0,
            top_scorer_name=top_scorer.student_name if top_scorer else "N/A",
            need_help_count=need_help,
            avg_time_min=round(avg_time, 1),
            ai_graded_pct=100.0,
        ),
        student_scores=sorted(student_scores, key=lambda s: -s.percentage),
        not_submitted_students=not_submitted_students,
        question_analysis=question_analysis,
        ai_insights=cached_insights,
        reteach_recommendations=cached_reteach,
    )


@router.post("/teacher/dashboard/{assignment_id}/generate-insights")
async def generate_insights(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Generate (or regenerate) AI insights for an assignment and cache them."""
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Get submissions
    result = await db.execute(
        select(Submission).where(
            Submission.assignment_id == assignment_id,
            Submission.status == SubmissionStatus.GRADED,
        )
    )
    submissions = result.scalars().all()

    # Get paper & questions
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
    paper = result.scalar_one_or_none()
    questions = []
    for qid in (paper.question_ids if paper else []):
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            questions.append(q)

    # Compute metrics
    all_students_result = await db.execute(select(Student))
    all_students = all_students_result.scalars().all()
    target_students = [
        s for s in all_students
        if f"{s.grade}{s.section}" in (assignment.class_ids or [])
    ]
    total_students = max(len(target_students), len(submissions))
    scores = [s.percentage or 0 for s in submissions]
    class_avg = sum(scores) / len(scores) if scores else 0
    need_help = sum(1 for s in scores if s < 50)

    # Build student scores for context
    submitted_student_ids = set()
    student_score_data = []
    for sub in submissions:
        result = await db.execute(select(Student).where(Student.id == sub.student_id))
        student = result.scalar_one_or_none()
        result = await db.execute(select(User).where(User.id == student.user_id)) if student else None
        student_user = result.scalar_one_or_none() if result else None
        name = student_user.full_name if student_user else "Unknown"
        if student:
            submitted_student_ids.add(student.id)
        pct = sub.percentage or 0
        status = "Excellent" if pct >= 90 else "Good" if pct >= 70 else "Needs revision" if pct >= 50 else "Needs support"
        student_score_data.append({"name": name, "percentage": pct, "status": status})

    not_submitted_names = []
    for s in target_students:
        if s.id not in submitted_student_ids:
            result = await db.execute(select(User).where(User.id == s.user_id))
            s_user = result.scalar_one_or_none()
            not_submitted_names.append(s_user.full_name if s_user else "Unknown")

    # Question analysis
    qa_data = []
    for i, q in enumerate(questions):
        correct_count = 0
        for sub in submissions:
            fb_data = sub.ai_feedback or {}
            if isinstance(fb_data, list):
                feedback = next((f for f in fb_data if f.get("question_id") == str(q.id)), {})
            else:
                feedback = fb_data.get(str(q.id), {})
            if feedback.get("score", 0) == q.marks:
                correct_count += 1
        correct_pct = (correct_count / len(submissions) * 100) if submissions else 0
        q_status = "well_understood" if correct_pct >= 70 else ("needs_practice" if correct_pct >= 50 else "needs_reteaching")
        qa_data.append({
            "question_id": str(q.id),
            "question_num": i + 1,
            "question_text": q.text[:100],
            "correct_pct": round(correct_pct, 1),
            "status": q_status,
        })

    # Call LLM
    insights_data = await generate_dashboard_insights(
        class_data={
            "class_average": round(class_avg, 1),
            "need_help": need_help,
            "total_submitted": len(submissions),
            "total_students": total_students,
            "pending": total_students - len(submissions),
            "top_score": max(scores) if scores else 0,
            "lowest_score": min(scores) if scores else 0,
            "student_scores": student_score_data,
            "not_submitted": not_submitted_names,
        },
        question_analysis=qa_data,
        subject=paper.subject if paper else "",
        grade=paper.grade if paper else "",
    )

    # Normalize insights
    raw_insights = insights_data.get("insights", [])
    normalized = []
    for item in raw_insights:
        if isinstance(item, str):
            normalized.append(item)
        elif isinstance(item, dict):
            text = item.get("observation") or item.get("insight") or item.get("text") or str(item)
            normalized.append(text)
        else:
            normalized.append(str(item))

    # Cache in DB
    cache_data = {
        "insights": normalized,
        "reteach_recommendations": insights_data.get("reteach_recommendations", []),
    }
    assignment.cached_insights = cache_data
    await db.flush()

    return cache_data


# ── Student Submission Detail (for teacher) ─────────────

class QuestionDetail(BaseModel):
    question_id: str
    question_num: int
    question_text: str
    question_type: str
    options: list[str] | None
    correct_answer: str
    student_answer: str
    marks: int
    score: int
    max_score: int
    feedback: str


class StudentSubmissionDetail(BaseModel):
    student_id: uuid.UUID
    student_name: str
    assignment_id: uuid.UUID
    submission_id: uuid.UUID
    score: int
    total_marks: int
    percentage: int
    time_taken_min: int | None
    submitted_at: str | None
    questions: list[QuestionDetail]
    overall_feedback: str


@router.get("/teacher/dashboard/{assignment_id}/student/{student_id}", response_model=StudentSubmissionDetail)
async def get_student_submission_detail(
    assignment_id: uuid.UUID,
    student_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Get detailed submission for a specific student on an assignment."""
    # Get the submission
    result = await db.execute(
        select(Submission).where(
            Submission.assignment_id == assignment_id,
            Submission.student_id == student_id,
        )
    )
    submission = result.scalar_one_or_none()
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    # Get student name
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.scalar_one_or_none()
    student_user = None
    if student:
        result = await db.execute(select(User).where(User.id == student.user_id))
        student_user = result.scalar_one_or_none()
    student_name = student_user.full_name if student_user else "Unknown"

    # Get assignment → paper → questions
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
    paper = result.scalar_one_or_none()

    # Build question details
    question_details = []
    answers = submission.answers or {}
    feedback_map = submission.ai_feedback or {}

    for i, qid in enumerate(paper.question_ids if paper else []):
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if not q:
            continue

        fb = feedback_map.get(str(q.id), {})
        question_details.append(QuestionDetail(
            question_id=str(q.id),
            question_num=i + 1,
            question_text=q.text,
            question_type=q.type.value,
            options=q.options,
            correct_answer=q.correct_answer,
            student_answer=answers.get(str(q.id), "(not answered)"),
            marks=q.marks,
            score=fb.get("score", 0),
            max_score=fb.get("max_score", q.marks),
            feedback=fb.get("feedback", ""),
        ))

    # Try to get overall feedback from the eval result
    overall_fb = ""
    if isinstance(feedback_map, dict):
        overall_fb = feedback_map.get("overall_feedback", "")

    return StudentSubmissionDetail(
        student_id=student_id,
        student_name=student_name,
        assignment_id=assignment_id,
        submission_id=submission.id,
        score=submission.score or 0,
        total_marks=submission.total_marks or 0,
        percentage=submission.percentage or 0,
        time_taken_min=submission.time_taken_min,
        submitted_at=str(submission.submitted_at) if submission.submitted_at else None,
        questions=question_details,
        overall_feedback=overall_fb,
    )


# ── Student Learning DNA ────────────────────────────────

@router.get("/student/learning-dna", response_model=LearningDNAResponse)
async def get_learning_dna(
    user: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    result = await db.execute(select(LearningDNA).where(LearningDNA.student_id == student.id))
    dna = result.scalar_one_or_none()
    if not dna:
        raise HTTPException(status_code=404, detail="Learning DNA not yet generated")
    return dna


# ── Parent Daily Brief ──────────────────────────────────

@router.get("/parent/daily-brief", response_model=ParentDailyBrief)
async def parent_daily_brief(
    student_id: uuid.UUID,
    user: User = Depends(require_role("parent")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    result = await db.execute(select(User).where(User.id == student.user_id))
    student_user = result.scalar_one_or_none()

    # Get recent submissions
    result = await db.execute(
        select(Submission).where(Submission.student_id == student_id).order_by(Submission.submitted_at.desc()).limit(5)
    )
    recent = result.scalars().all()

    daily_data = {
        "submissions_today": len(recent),
        "scores": [{"score": s.score, "total": s.total_marks, "pct": s.percentage} for s in recent],
    }

    brief = await generate_parent_brief(
        student_name=student_user.full_name if student_user else "Student",
        daily_data=daily_data,
    )

    from datetime import date
    return ParentDailyBrief(
        student_name=student_user.full_name if student_user else "Student",
        date=str(date.today()),
        summary=brief.get("summary", ""),
        achievements=brief.get("achievements", []),
        struggles=brief.get("struggles", []),
        action_for_parent=brief.get("action_for_parent", ""),
        overall_mood=brief.get("overall_mood", "Unknown"),
    )
