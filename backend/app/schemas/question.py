from pydantic import BaseModel
import uuid
from datetime import datetime


# --- Question Generation ---
class GenerateQuestionsRequest(BaseModel):
    content_id: uuid.UUID
    num_questions: int = 20
    question_types: list[str] = ["mcq", "short_answer", "long_answer", "true_false", "fill_blank"]
    difficulty_ratio: dict = {"easy": 30, "medium": 50, "hard": 20}  # percentages
    teacher_instruction: str | None = None  # e.g. "only create long answers" or "focus on photosynthesis"
    type_breakdown: dict | None = None  # e.g. {"mcq": 5, "true_false": 5} — exact counts per type


class QuestionResponse(BaseModel):
    id: uuid.UUID
    type: str
    text: str
    options: list[str] | None
    correct_answer: str
    explanation: str | None
    difficulty: str
    marks: int
    bloom_level: str
    topic: str
    ai_verified: bool
    verification_log: dict | None

    model_config = {"from_attributes": True}


# --- Paper Building ---
class BuildPaperRequest(BaseModel):
    content_id: uuid.UUID
    title: str
    total_marks: int
    time_limit_min: int
    difficulty_ratio: dict = {"easy": 30, "medium": 50, "hard": 20}
    question_types: list[str] | None = None  # filter
    topic_coverage: dict | None = None  # {"photosynthesis": 40, "cell_respiration": 60}
    question_ids: list[str] | None = None  # specific question IDs from the reviewed set


class PaperResponse(BaseModel):
    id: uuid.UUID
    title: str
    subject: str
    grade: str
    total_marks: int
    time_limit_min: int
    difficulty_ratio: dict
    questions: list[QuestionResponse]
    verification_summary: dict | None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class VerifyPaperResponse(BaseModel):
    paper_id: uuid.UUID
    total_questions: int
    verified_correct: int
    flagged: int
    flags: list[dict]  # [{question_index, issue, severity, suggestion}]
    topic_coverage_pct: float
    marks_balance: str  # "Excellent", "Good", "Needs adjustment"
    overall_quality: str  # "Ready", "Needs review"


class SwapQuestionRequest(BaseModel):
    old_question_id: uuid.UUID
    new_question_id: uuid.UUID | None = None  # if None, AI picks a replacement


class UpdatePaperRequest(BaseModel):
    title: str | None = None
    total_marks: int | None = None
    time_limit_min: int | None = None
    question_ids: list[str] | None = None  # replace question list


class UpdateQuestionRequest(BaseModel):
    text: str | None = None
    options: list[str] | None = None
    correct_answer: str | None = None
    explanation: str | None = None
    difficulty: str | None = None
    marks: int | None = None
    type: str | None = None
    topic: str | None = None
