"""Shared agent state definitions for LangGraph workflows."""

from __future__ import annotations
from typing import TypedDict, Annotated
from operator import add


class ContentState(TypedDict, total=False):
    """State flowing through the teacher workflow graph."""
    # Input
    content_id: str
    extracted_text: str
    subject: str
    grade: str
    teacher_id: str

    # NOVA — content parsing output
    concepts: list[str]
    key_vocabulary: list[str]

    # PLAN — lesson generation output
    lesson: dict  # full lesson plan

    # NOVA — question generation output
    questions: list[dict]

    # Paper building
    paper_blueprint: dict
    selected_questions: list[dict]

    # VERIFY — verification output
    verification_result: dict
    flags: list[dict]

    # Assign
    assignment_config: dict

    # EVAL — evaluation output
    evaluations: list[dict]

    # INSIGHT — dashboard insights
    insights: list[str]
    reteach_recommendations: list[dict]

    # Control
    current_step: str
    errors: Annotated[list[str], add]


class EvalState(TypedDict, total=False):
    """State for the submission evaluation sub-graph."""
    submission_id: str
    student_id: str
    questions: list[dict]
    student_answers: dict  # {question_id: answer_text}
    evaluations: dict  # {question_id: {score, max_score, feedback}}
    total_score: int
    total_marks: int
    percentage: float


class LearningDNAState(TypedDict, total=False):
    """State for updating a student's Learning DNA profile."""
    student_id: str
    recent_submissions: list[dict]
    current_dna: dict
    updated_dna: dict
    recommendations: list[str]
