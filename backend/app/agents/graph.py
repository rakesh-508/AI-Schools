"""LangGraph workflow orchestrator — the main teacher workflow graph.

This defines the multi-step AI pipeline:
  Upload Content → Parse → Generate Lesson + Questions → Verify → (Assign → Eval → Insights)
"""

from langgraph.graph import StateGraph, END
from app.agents.state import ContentState, EvalState
from app.agents.nova_agent import parse_content_node, generate_questions_node
from app.agents.plan_agent import generate_lesson_node
from app.agents.verify_agent import verify_paper_node
from app.agents.eval_agent import evaluate_submission_node


# ──────────────────────────────────────────────────────────
# 1. TEACHER CONTENT WORKFLOW GRAPH
#    Content → Parse → (Lesson Plan + Question Bank) → Verify
# ──────────────────────────────────────────────────────────

def build_teacher_content_graph() -> StateGraph:
    """Build the LangGraph for the teacher content-to-paper workflow."""
    graph = StateGraph(ContentState)

    # Add nodes
    graph.add_node("parse_content", parse_content_node)
    graph.add_node("generate_lesson", generate_lesson_node)
    graph.add_node("generate_questions", generate_questions_node)
    graph.add_node("verify_paper", verify_paper_node)

    # Define edges
    graph.set_entry_point("parse_content")

    # After parsing, generate lesson and questions in sequence
    # (LangGraph doesn't support parallel branches in basic mode,
    #  so we chain them: parse → lesson → questions → verify)
    graph.add_edge("parse_content", "generate_lesson")
    graph.add_edge("generate_lesson", "generate_questions")
    graph.add_edge("generate_questions", "verify_paper")
    graph.add_edge("verify_paper", END)

    return graph.compile()


# ──────────────────────────────────────────────────────────
# 2. SUBMISSION EVALUATION GRAPH
#    Submission → AI Evaluate → Done
# ──────────────────────────────────────────────────────────

def build_eval_graph() -> StateGraph:
    """Build the LangGraph for evaluating a student submission."""
    graph = StateGraph(EvalState)

    graph.add_node("evaluate", evaluate_submission_node)

    graph.set_entry_point("evaluate")
    graph.add_edge("evaluate", END)

    return graph.compile()


# ──────────────────────────────────────────────────────────
# Compiled graph instances (used by API routes)
# ──────────────────────────────────────────────────────────

teacher_workflow = build_teacher_content_graph()
eval_workflow = build_eval_graph()


async def run_teacher_pipeline(
    extracted_text: str,
    subject: str,
    grade: str,
    content_id: str,
    teacher_id: str,
    paper_blueprint: dict | None = None,
) -> dict:
    """Run the full teacher workflow: parse → lesson → questions → verify."""
    initial_state: ContentState = {
        "content_id": content_id,
        "extracted_text": extracted_text,
        "subject": subject,
        "grade": grade,
        "teacher_id": teacher_id,
        "paper_blueprint": paper_blueprint or {
            "num_questions": 20,
            "question_types": ["mcq", "short_answer", "long_answer", "true_false", "fill_blank"],
            "difficulty_ratio": {"easy": 30, "medium": 50, "hard": 20},
        },
        "errors": [],
    }
    result = await teacher_workflow.ainvoke(initial_state)
    return result


async def run_question_generation(
    extracted_text: str,
    subject: str,
    grade: str,
    paper_blueprint: dict,
) -> dict:
    """Lightweight pipeline: parse content → generate questions only (no lesson, no verify)."""
    # Step 1: Parse content
    parse_state: ContentState = {
        "extracted_text": extracted_text,
        "subject": subject,
        "grade": grade,
        "paper_blueprint": paper_blueprint,
        "errors": [],
    }
    parse_result = await parse_content_node(parse_state)

    # Step 2: Generate questions with parsed concepts
    gen_state: ContentState = {
        **parse_state,
        "concepts": parse_result.get("concepts", []),
        "key_vocabulary": parse_result.get("key_vocabulary", []),
    }
    gen_result = await generate_questions_node(gen_state)

    return gen_result


async def run_eval_pipeline(
    submission_id: str,
    student_id: str,
    questions: list[dict],
    student_answers: dict,
) -> dict:
    """Run AI evaluation on a student submission."""
    initial_state: EvalState = {
        "submission_id": submission_id,
        "student_id": student_id,
        "questions": questions,
        "student_answers": student_answers,
    }
    result = await eval_workflow.ainvoke(initial_state)
    return result
