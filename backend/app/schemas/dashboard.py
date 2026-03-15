from pydantic import BaseModel
import uuid


class DashboardMetrics(BaseModel):
    class_average: float
    total_submitted: int
    total_students: int
    pending: int
    top_score: float
    top_scorer_name: str
    need_help_count: int  # below 50%
    avg_time_min: float
    ai_graded_pct: float


class StudentScore(BaseModel):
    student_id: uuid.UUID
    student_name: str
    initials: str
    score: int
    total_marks: int
    percentage: float
    status: str  # "Excellent", "Good", "Needs revision", "Needs support", "Alert"
    time_taken_min: int | None


class QuestionAnalysis(BaseModel):
    question_id: uuid.UUID
    question_num: int
    question_text: str
    correct_pct: float
    status: str  # "well_understood", "needs_practice", "needs_reteaching"


class StudentBasic(BaseModel):
    student_id: uuid.UUID
    student_name: str
    initials: str
    class_id: str


class DashboardResponse(BaseModel):
    assignment_id: uuid.UUID
    metrics: DashboardMetrics
    student_scores: list[StudentScore]
    not_submitted_students: list[StudentBasic]
    question_analysis: list[QuestionAnalysis]
    ai_insights: list[str]
    reteach_recommendations: list[dict]


class LearningDNAResponse(BaseModel):
    student_id: uuid.UUID
    learning_style: str | None
    strengths: list[str]
    weaknesses: list[str]
    topic_mastery: dict
    engagement_score: float
    preferred_format: str | None
    career_interests: list[str]

    model_config = {"from_attributes": True}


class ParentDailyBrief(BaseModel):
    student_name: str
    date: str
    summary: str
    achievements: list[str]
    struggles: list[dict]  # [{topic, suggestion, video_url}]
    action_for_parent: str
    overall_mood: str  # "Great day", "Needs attention"
