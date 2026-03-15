"""Assignment routes — assign papers, manage submissions."""

import uuid
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.student import Teacher, Student
from app.models.question import QuestionPaper, Question
from app.models.assignment import Assignment, Submission, AssignmentStatus, SubmissionStatus
from app.schemas.assignment import (
    CreateAssignmentRequest, UpdateAssignmentRequest, AssignmentResponse,
    SubmitAnswersRequest, SubmissionResponse,
)
from app.agents.graph import run_eval_pipeline
from app.utils.deps import require_role

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Assignments"])


# ── Teacher: Create Assignment ──────────────────────────

@router.post("/teacher/assignments", response_model=AssignmentResponse)
async def create_assignment(
    req: CreateAssignmentRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    # Verify paper exists
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == req.paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Question paper not found")

    assignment = Assignment(
        title=req.title,
        paper_id=req.paper_id,
        teacher_id=teacher.id,
        class_ids=req.class_ids,
        deadline=req.deadline,
        is_timed=req.is_timed,
        time_limit_min=req.time_limit_min,
        is_graded=req.is_graded,
        show_answers_after=req.show_answers_after,
        randomize_questions=req.randomize_questions,
        randomize_options=req.randomize_options,
        allow_reattempt=req.allow_reattempt,
        reattempt_class_ids=req.reattempt_class_ids,
        reattempt_student_ids=req.reattempt_student_ids,
        adaptive_settings=req.adaptive_settings,
        status=AssignmentStatus.ACTIVE,
    )
    db.add(assignment)
    await db.flush()
    return assignment


@router.get("/teacher/assignments", response_model=list[AssignmentResponse])
async def list_assignments(
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher profile not found")

    result = await db.execute(
        select(Assignment).where(Assignment.teacher_id == teacher.id).order_by(Assignment.created_at.desc())
    )
    return result.scalars().all()


@router.get("/teacher/assignments/{assignment_id}/submissions", response_model=list[SubmissionResponse])
async def get_assignment_submissions(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """List all submissions for a specific assignment."""
    result = await db.execute(
        select(Submission).where(Submission.assignment_id == assignment_id).order_by(Submission.submitted_at.desc())
    )
    return result.scalars().all()


@router.put("/teacher/assignments/{assignment_id}", response_model=AssignmentResponse)
async def update_assignment(
    assignment_id: uuid.UUID,
    req: UpdateAssignmentRequest,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Update assignment settings (title, deadline, toggles, reattempt rules)."""
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    for field, value in req.model_dump(exclude_unset=True).items():
        setattr(assignment, field, value)
    await db.flush()
    return assignment


@router.delete("/teacher/assignments/{assignment_id}", status_code=204)
async def delete_assignment(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """Delete an assignment and all its submissions."""
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    # Verify ownership
    result = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
    teacher = result.scalar_one_or_none()
    if not teacher or assignment.teacher_id != teacher.id:
        raise HTTPException(status_code=403, detail="Not your assignment")
    # Delete submissions first
    subs = await db.execute(select(Submission).where(Submission.assignment_id == assignment_id))
    for sub in subs.scalars().all():
        await db.delete(sub)
    await db.flush()
    # Now delete the assignment
    await db.delete(assignment)
    await db.flush()
    return Response(status_code=204)


@router.get("/teacher/class-students")
async def list_class_students(
    class_id: str | None = None,
    user: User = Depends(require_role("teacher")),
    db: AsyncSession = Depends(get_db),
):
    """List students, optionally filtered by class (grade+section)."""
    from app.models.user import User as UserModel
    query = select(Student, UserModel).join(UserModel, Student.user_id == UserModel.id)
    results = await db.execute(query)
    students = []
    for s, u in results.all():
        student_class = f"{s.grade}{s.section}"
        if class_id and student_class != class_id:
            continue
        students.append({
            "id": str(s.id),
            "user_id": str(s.user_id),
            "name": u.full_name,
            "email": u.email,
            "class_id": student_class,
            "grade": s.grade,
            "section": s.section,
        })
    return students


# ── Student: Take Exam & Submit ─────────────────────────

@router.get("/student/assignments", response_model=list[AssignmentResponse])
async def student_assignments(
    user: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
):
    """List assignments available for the student's class."""
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    student_class = f"{student.grade}{student.section}"
    result = await db.execute(
        select(Assignment).where(Assignment.status == AssignmentStatus.ACTIVE)
    )
    assignments = result.scalars().all()
    # Filter assignments that include this student's class
    return [a for a in assignments if student_class in a.class_ids]


@router.get("/student/assignments/{assignment_id}/exam")
async def start_exam(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
):
    """Load exam questions for a student (without correct answers)."""
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    if datetime.now(timezone.utc) > assignment.deadline:
        raise HTTPException(status_code=400, detail="Assignment deadline has passed")

    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    import random
    questions = []
    for qid in paper.question_ids:
        result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
        q = result.scalar_one_or_none()
        if q:
            q_data = {
                "id": str(q.id),
                "type": q.type.value,
                "text": q.text,
                "marks": q.marks,
                "options": q.options,
            }
            # Randomize options if enabled
            if assignment.randomize_options and q.options:
                q_data["options"] = random.sample(q.options, len(q.options))
            questions.append(q_data)

    if assignment.randomize_questions:
        random.shuffle(questions)

    return {
        "assignment_id": str(assignment_id),
        "title": assignment.title,
        "subject": paper.subject,
        "grade": paper.grade,
        "total_marks": paper.total_marks,
        "time_limit_min": assignment.time_limit_min if assignment.is_timed else None,
        "is_timed": assignment.is_timed,
        "show_answers_after": assignment.show_answers_after,
        "allow_reattempt": assignment.allow_reattempt,
        "reattempt_class_ids": assignment.reattempt_class_ids or [],
        "reattempt_student_ids": assignment.reattempt_student_ids or [],
        "questions": questions,
    }


@router.post("/student/assignments/{assignment_id}/submit", response_model=SubmissionResponse)
async def submit_exam(
    assignment_id: uuid.UUID,
    req: SubmitAnswersRequest,
    user: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
):
    """Submit answers and get AI grading."""
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Check deadline
    if datetime.now(timezone.utc) > assignment.deadline:
        raise HTTPException(status_code=400, detail="Assignment deadline has passed")

    # Check reattempt policy
    student_class = f"{student.grade}{student.section}"
    student_id_str = str(student.id)

    # Determine if this student can reattempt
    can_reattempt = assignment.allow_reattempt  # global toggle
    if not can_reattempt:
        # Check class-level override
        reattempt_classes = assignment.reattempt_class_ids or []
        if student_class in reattempt_classes:
            can_reattempt = True
        # Check student-level override
        reattempt_students = assignment.reattempt_student_ids or []
        if student_id_str in reattempt_students:
            can_reattempt = True

    if not can_reattempt:
        existing = await db.execute(
            select(Submission).where(
                Submission.assignment_id == assignment_id,
                Submission.student_id == student.id,
                Submission.status == SubmissionStatus.GRADED,
            ).limit(1)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="You have already submitted this exam. Re-attempts are not allowed.")

    # Load the paper's questions
    result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
    paper = result.scalar_one_or_none()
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
                "marks": q.marks,
            })

    # Run AI evaluation (with fallback if LLM fails)
    try:
        eval_result = await run_eval_pipeline(
            submission_id=str(uuid.uuid4()),
            student_id=str(student.id),
            questions=questions_data,
            student_answers=req.answers,
        )
        logger.info("AI eval completed: score=%s/%s (%s%%)",
                     eval_result.get("total_score"), eval_result.get("total_marks"), eval_result.get("percentage"))
    except Exception as e:
        logger.error("AI evaluation failed: %s — using fallback grading", e, exc_info=True)
        # Fallback: simple exact-match grading without AI
        evaluations = {}
        total_score = 0
        total_marks = 0
        for q in questions_data:
            qid = str(q["id"])
            student_ans = str(req.answers.get(qid, "")).strip().lower()
            correct_ans = str(q["correct_answer"]).strip().lower()
            max_score = q["marks"]
            total_marks += max_score
            if student_ans == correct_ans:
                score = max_score
                feedback = "Correct!"
                feedback_hidden = "Correct! Well done."
            elif student_ans:
                # Give partial credit for non-exact matches on non-MCQ
                if q["type"] in ("short_answer", "long_answer"):
                    score = max(1, max_score // 3)
                    feedback = "Partial credit — AI grading was unavailable."
                    feedback_hidden = "Partial credit awarded. Review this topic for a better understanding."
                else:
                    score = 0
                    feedback = "Incorrect."
                    feedback_hidden = "Incorrect. Review this topic and try again."
            else:
                score = 0
                feedback = "Not answered."
                feedback_hidden = "Not answered."
            total_score += score
            evaluations[qid] = {"score": score, "max_score": max_score, "feedback": feedback, "feedback_hidden": feedback_hidden}
        percentage = round(total_score / total_marks * 100) if total_marks > 0 else 0
        eval_result = {
            "evaluations": evaluations,
            "total_score": total_score,
            "total_marks": total_marks,
            "percentage": percentage,
        }

    # Ensure values are proper integers
    score_val = int(eval_result.get("total_score", 0) or 0)
    total_val = int(eval_result.get("total_marks", 0) or 0)
    pct_val = int(eval_result.get("percentage", 0) or 0)

    # Normalize evaluations to a dict keyed by question_id
    # LLM sometimes returns a list instead of a dict
    raw_evals = eval_result.get("evaluations", {})
    if isinstance(raw_evals, list):
        evals_dict = {}
        for item in raw_evals:
            qid = item.get("question_id", "")
            evals_dict[qid] = {
                "score": item.get("score", 0),
                "max_score": item.get("max_score", 0),
                "feedback": item.get("feedback", ""),
            }
        raw_evals = evals_dict

    # Recalculate totals from individual evaluations for accuracy
    if raw_evals:
        calc_score = sum(v.get("score", 0) for v in raw_evals.values())
        calc_total = sum(v.get("max_score", 0) for v in raw_evals.values())
        if calc_total > 0:
            score_val = int(calc_score)
            total_val = int(calc_total)
            pct_val = round(calc_score / calc_total * 100)

    submission = Submission(
        assignment_id=assignment_id,
        student_id=student.id,
        answers=req.answers,
        score=score_val,
        total_marks=total_val,
        percentage=pct_val,
        ai_feedback=raw_evals,
        time_taken_min=req.time_taken_min,
        status=SubmissionStatus.GRADED,
        submitted_at=datetime.now(timezone.utc),
        graded_at=datetime.now(timezone.utc),
    )
    db.add(submission)
    await db.flush()

    # Build response with questions+correct answers if show_answers_after
    response_data = SubmissionResponse.model_validate(submission).model_dump()

    # If answers should not be shown, strip revealing feedback
    if not assignment.show_answers_after:
        sanitized_feedback = {}
        for qid, fb in (raw_evals or {}).items():
            sanitized_feedback[qid] = {
                "score": fb.get("score", 0),
                "max_score": fb.get("max_score", 0),
                "feedback": fb.get("feedback_hidden", fb.get("feedback", "")),
            }
        response_data["ai_feedback"] = sanitized_feedback

    if assignment.show_answers_after:
        qa_list = []
        for q in questions_data:
            qa_list.append({
                "id": q["id"],
                "text": q["text"],
                "type": q["type"],
                "options": q.get("options"),
                "correct_answer": q["correct_answer"],
                "student_answer": req.answers.get(q["id"], ""),
                "marks": q["marks"],
            })
        response_data["questions_with_answers"] = qa_list
    return response_data


@router.get("/student/assignments/{assignment_id}/submission")
async def get_my_submission(
    assignment_id: uuid.UUID,
    user: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
):
    """Check if the student already has a submission for this assignment."""
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    result = await db.execute(
        select(Submission).where(
            Submission.assignment_id == assignment_id,
            Submission.student_id == student.id,
        ).order_by(Submission.submitted_at.desc()).limit(1)
    )
    submission = result.scalar_one_or_none()
    if not submission:
        return {"has_submission": False}

    # Load assignment to check show_answers_after
    result = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
    assignment = result.scalar_one_or_none()

    response = {
        "has_submission": True,
        "score": submission.score,
        "total_marks": submission.total_marks,
        "percentage": submission.percentage,
        "ai_feedback": submission.ai_feedback,
        "submitted_at": str(submission.submitted_at) if submission.submitted_at else None,
        "show_answers_after": assignment.show_answers_after if assignment else False,
    }

    # If answers should not be shown, use hidden feedback
    if assignment and not assignment.show_answers_after and submission.ai_feedback:
        sanitized = {}
        for qid, fb in submission.ai_feedback.items():
            if isinstance(fb, dict):
                sanitized[qid] = {
                    "score": fb.get("score", 0),
                    "max_score": fb.get("max_score", 0),
                    "feedback": fb.get("feedback_hidden", fb.get("feedback", "")),
                }
            else:
                sanitized[qid] = fb
        response["ai_feedback"] = sanitized

    # Determine if this student can reattempt (granular)
    can_reattempt = False
    if assignment:
        student_class = f"{student.grade}{student.section}"
        student_id_str = str(student.id)
        can_reattempt = assignment.allow_reattempt
        if not can_reattempt:
            reattempt_classes = assignment.reattempt_class_ids or []
            if student_class in reattempt_classes:
                can_reattempt = True
            reattempt_students = assignment.reattempt_student_ids or []
            if student_id_str in reattempt_students:
                can_reattempt = True
    response["allow_reattempt"] = can_reattempt

    # Include questions with answers if allowed
    if assignment and assignment.show_answers_after:
        paper_result = await db.execute(select(QuestionPaper).where(QuestionPaper.id == assignment.paper_id))
        paper = paper_result.scalar_one_or_none()
        if paper:
            qa_list = []
            for qid in paper.question_ids:
                q_result = await db.execute(select(Question).where(Question.id == uuid.UUID(qid)))
                q = q_result.scalar_one_or_none()
                if q:
                    qa_list.append({
                        "id": str(q.id),
                        "text": q.text,
                        "type": q.type.value,
                        "options": q.options,
                        "correct_answer": q.correct_answer,
                        "student_answer": submission.answers.get(str(q.id), ""),
                        "marks": q.marks,
                    })
            response["questions_with_answers"] = qa_list

    return response
