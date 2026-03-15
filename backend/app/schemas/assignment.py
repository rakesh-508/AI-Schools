from pydantic import BaseModel
import uuid
from datetime import datetime


class CreateAssignmentRequest(BaseModel):
    title: str = "Untitled Test"
    paper_id: uuid.UUID
    class_ids: list[str]  # ["7A", "7B"]
    deadline: datetime
    is_timed: bool = True
    time_limit_min: int = 60
    is_graded: bool = True
    show_answers_after: bool = True
    randomize_questions: bool = True
    randomize_options: bool = True
    allow_reattempt: bool = False
    reattempt_class_ids: list[str] = []   # classes allowed to re-attempt
    reattempt_student_ids: list[str] = [] # specific student IDs allowed
    adaptive_settings: dict | None = None


class UpdateAssignmentRequest(BaseModel):
    title: str | None = None
    class_ids: list[str] | None = None
    deadline: datetime | None = None
    is_timed: bool | None = None
    time_limit_min: int | None = None
    is_graded: bool | None = None
    show_answers_after: bool | None = None
    randomize_questions: bool | None = None
    randomize_options: bool | None = None
    allow_reattempt: bool | None = None
    reattempt_class_ids: list[str] | None = None
    reattempt_student_ids: list[str] | None = None


class AssignmentResponse(BaseModel):
    id: uuid.UUID
    title: str
    paper_id: uuid.UUID
    class_ids: list[str]
    deadline: datetime
    is_timed: bool
    time_limit_min: int
    is_graded: bool
    show_answers_after: bool
    randomize_questions: bool
    randomize_options: bool
    allow_reattempt: bool
    reattempt_class_ids: list[str]
    reattempt_student_ids: list[str]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SubmitAnswersRequest(BaseModel):
    answers: dict  # {question_id: "student answer text"}
    time_taken_min: int


class SubmissionResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    score: int | None
    total_marks: int | None
    percentage: int | None
    ai_feedback: dict | None
    time_taken_min: int | None
    status: str
    submitted_at: datetime | None
    questions_with_answers: list[dict] | None = None  # only when show_answers_after

    model_config = {"from_attributes": True}
