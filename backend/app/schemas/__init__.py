from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse, UserResponse
from app.schemas.lesson import (
    ContentUploadRequest, ContentResponse,
    GenerateLessonRequest, LessonResponse, UpdateLessonRequest,
)
from app.schemas.question import (
    GenerateQuestionsRequest, QuestionResponse,
    BuildPaperRequest, PaperResponse, VerifyPaperResponse, SwapQuestionRequest,
)
from app.schemas.assignment import (
    CreateAssignmentRequest, AssignmentResponse,
    SubmitAnswersRequest, SubmissionResponse,
)
from app.schemas.dashboard import (
    DashboardMetrics, StudentScore, QuestionAnalysis,
    DashboardResponse, LearningDNAResponse, ParentDailyBrief,
)

__all__ = [
    "RegisterRequest", "LoginRequest", "TokenResponse", "UserResponse",
    "ContentUploadRequest", "ContentResponse",
    "GenerateLessonRequest", "LessonResponse", "UpdateLessonRequest",
    "GenerateQuestionsRequest", "QuestionResponse",
    "BuildPaperRequest", "PaperResponse", "VerifyPaperResponse", "SwapQuestionRequest",
    "CreateAssignmentRequest", "AssignmentResponse",
    "SubmitAnswersRequest", "SubmissionResponse",
    "DashboardMetrics", "StudentScore", "QuestionAnalysis",
    "DashboardResponse", "LearningDNAResponse", "ParentDailyBrief",
]
