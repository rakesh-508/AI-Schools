from app.api.auth import router as auth_router
from app.api.teacher import router as teacher_router
from app.api.question_paper import router as question_paper_router
from app.api.assignment import router as assignment_router
from app.api.dashboard import router as dashboard_router
from app.api.admin import router as admin_router

__all__ = [
    "auth_router",
    "teacher_router",
    "question_paper_router",
    "assignment_router",
    "dashboard_router",
    "admin_router",
]
