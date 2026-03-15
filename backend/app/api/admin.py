"""Admin routes — manage users, students, teachers."""

import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User, UserRole
from app.models.student import Student, Teacher
from app.models.assignment import Assignment, Submission
from app.utils.deps import require_role, hash_password

router = APIRouter(prefix="/admin", tags=["Admin"])


# ── Schemas ─────────────────────────────────────────────

class UserListItem(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: str
    is_active: bool
    # Student extras
    grade: str | None = None
    section: str | None = None
    # Teacher extras
    subject: str | None = None
    classes: list[str] | None = None

    model_config = {"from_attributes": True}


class CreateUserRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str  # teacher, student, parent, admin
    grade: str | None = None     # for students
    section: str | None = None   # for students
    subject: str | None = None   # for teachers
    classes: list[str] | None = None  # for teachers


class UpdateUserRequest(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    is_active: bool | None = None
    grade: str | None = None
    section: str | None = None
    subject: str | None = None
    classes: list[str] | None = None


# ── Endpoints ───────────────────────────────────────────

@router.get("/users", response_model=list[UserListItem])
async def list_users(
    role: str | None = None,
    user: User = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db),
):
    """List all users, optionally filtered by role."""
    query = select(User)
    if role:
        query = query.where(User.role == UserRole(role))
    query = query.order_by(User.created_at.desc())
    result = await db.execute(query)
    users = result.scalars().all()

    items = []
    for u in users:
        item = UserListItem(
            id=u.id, email=u.email, full_name=u.full_name,
            role=u.role.value, is_active=u.is_active,
        )
        # Enrich with student/teacher profile data
        if u.role == UserRole.STUDENT:
            r = await db.execute(select(Student).where(Student.user_id == u.id))
            s = r.scalar_one_or_none()
            if s:
                item.grade = s.grade
                item.section = s.section
        elif u.role == UserRole.TEACHER:
            r = await db.execute(select(Teacher).where(Teacher.user_id == u.id))
            t = r.scalar_one_or_none()
            if t:
                item.subject = t.subject
                item.classes = t.classes or []
        items.append(item)
    return items


@router.post("/users", response_model=UserListItem, status_code=201)
async def create_user(
    req: CreateUserRequest,
    user: User = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db),
):
    """Create a new user (with profile for student/teacher)."""
    existing = await db.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    new_user = User(
        email=req.email,
        password_hash=hash_password(req.password),
        full_name=req.full_name,
        role=UserRole(req.role),
    )
    db.add(new_user)
    await db.flush()

    item = UserListItem(
        id=new_user.id, email=new_user.email, full_name=new_user.full_name,
        role=new_user.role.value, is_active=new_user.is_active,
    )

    if req.role == "student":
        student = Student(
            user_id=new_user.id,
            grade=req.grade or "7",
            section=req.section or "A",
        )
        db.add(student)
        item.grade = student.grade
        item.section = student.section
    elif req.role == "teacher":
        teacher = Teacher(
            user_id=new_user.id,
            subject=req.subject or "General",
            classes=req.classes or [],
        )
        db.add(teacher)
        item.subject = teacher.subject
        item.classes = teacher.classes

    return item


@router.put("/users/{user_id}", response_model=UserListItem)
async def update_user(
    user_id: uuid.UUID,
    req: UpdateUserRequest,
    user: User = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db),
):
    """Update a user's profile."""
    result = await db.execute(select(User).where(User.id == user_id))
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    if req.full_name is not None:
        target.full_name = req.full_name
    if req.email is not None:
        target.email = req.email
    if req.is_active is not None:
        target.is_active = req.is_active

    item = UserListItem(
        id=target.id, email=target.email, full_name=target.full_name,
        role=target.role.value, is_active=target.is_active,
    )

    # Update student profile
    if target.role == UserRole.STUDENT:
        r = await db.execute(select(Student).where(Student.user_id == target.id))
        student = r.scalar_one_or_none()
        if student:
            if req.grade is not None:
                student.grade = req.grade
            if req.section is not None:
                student.section = req.section
            item.grade = student.grade
            item.section = student.section

    # Update teacher profile
    elif target.role == UserRole.TEACHER:
        r = await db.execute(select(Teacher).where(Teacher.user_id == target.id))
        teacher = r.scalar_one_or_none()
        if teacher:
            if req.subject is not None:
                teacher.subject = req.subject
            if req.classes is not None:
                teacher.classes = req.classes
            item.subject = teacher.subject
            item.classes = teacher.classes or []

    return item


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: uuid.UUID,
    user: User = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db),
):
    """Deactivate a user."""
    result = await db.execute(select(User).where(User.id == user_id))
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    target.is_active = False
    return {"message": "User deactivated"}


# ── Classes overview ────────────────────────────────────

class ClassTeacher(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
    subject: str

class ClassStudent(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    full_name: str
    email: str
    is_active: bool

class ClassOverview(BaseModel):
    class_id: str           # e.g. "7A"
    grade: str
    section: str
    student_count: int
    teacher_count: int
    assignment_count: int
    students: list[ClassStudent]
    teachers: list[ClassTeacher]


@router.get("/classes", response_model=list[ClassOverview])
async def list_classes(
    user: User = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db),
):
    """Aggregate all classes from students & teachers, with counts."""
    classes: dict[str, ClassOverview] = {}

    # Gather students
    result = await db.execute(
        select(Student, User).join(User, Student.user_id == User.id)
    )
    for s, u in result.all():
        cid = f"{s.grade}{s.section}"
        if cid not in classes:
            classes[cid] = ClassOverview(
                class_id=cid, grade=s.grade, section=s.section,
                student_count=0, teacher_count=0, assignment_count=0,
                students=[], teachers=[],
            )
        classes[cid].students.append(ClassStudent(
            id=s.id, user_id=u.id, full_name=u.full_name, email=u.email, is_active=u.is_active,
        ))
        classes[cid].student_count += 1

    # Gather teachers
    result = await db.execute(
        select(Teacher, User).join(User, Teacher.user_id == User.id).where(User.is_active == True)
    )
    for t, u in result.all():
        for cid in (t.classes or []):
            if cid not in classes:
                # Teacher assigned to a class with no students yet
                grade = ''.join(c for c in cid if c.isdigit()) or cid
                section = cid[len(grade):] if grade != cid else ''
                classes[cid] = ClassOverview(
                    class_id=cid, grade=grade, section=section,
                    student_count=0, teacher_count=0, assignment_count=0,
                    students=[], teachers=[],
                )
            # Avoid duplicates
            if not any(tc.id == t.id for tc in classes[cid].teachers):
                classes[cid].teachers.append(ClassTeacher(
                    id=t.id, full_name=u.full_name, email=u.email, subject=t.subject,
                ))
                classes[cid].teacher_count += 1

    # Count active assignments per class
    result = await db.execute(select(Assignment))
    for a in result.scalars().all():
        for cid in (a.class_ids or []):
            if cid in classes:
                classes[cid].assignment_count += 1

    # Sort by class_id
    return sorted(classes.values(), key=lambda c: c.class_id)
