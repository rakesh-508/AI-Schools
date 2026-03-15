"""EVAL Agent — AI-powered submission evaluator."""

import json
import logging
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_precise_llm, parse_llm_json
from app.agents.state import EvalState

logger = logging.getLogger(__name__)


async def evaluate_submission_node(state: EvalState) -> dict:
    """Evaluate a student's submission using AI grading."""
    llm = get_precise_llm()
    questions = state["questions"]
    answers = state["student_answers"]

    # Build the evaluation prompt
    qa_pairs = []
    for q in questions:
        qid = q.get("id", q.get("question_id", ""))
        student_ans = answers.get(str(qid), "")
        qa_pairs.append({
            "question_id": str(qid),
            "type": q["type"],
            "text": q["text"],
            "correct_answer": q["correct_answer"],
            "marks": q["marks"],
            "student_answer": student_ans,
        })

    try:
        response = await llm.ainvoke([
            SystemMessage(content="""You are EVAL, an expert AI exam grader for schools.
Evaluate each student answer against the correct answer.

For MCQ/True-False/Fill-in-blank: exact match grading (full marks or 0).
For Short Answer: grade on keyword presence + concept accuracy (partial marks OK).
For Long Answer: grade on structure, accuracy, completeness, and reasoning (detailed rubric).

For each question, return:
- question_id: string
- score: marks awarded (integer)
- max_score: total marks possible
- feedback: detailed feedback for the student explaining what was right/wrong (may include the correct answer)
- feedback_hidden: feedback that does NOT reveal the correct answer. Instead, give hints like "Review the topic of [topic]" or "You're on the right track but missed a key concept" or "Correct! Well done."

Return a JSON object with:
- evaluations: {question_id: {score, max_score, feedback, feedback_hidden}}
- total_score: sum of all scores
- total_marks: sum of all max_scores
- percentage: total_score / total_marks * 100 (rounded to integer)
- overall_feedback: one-paragraph summary for the student

Return ONLY valid JSON, no markdown."""),
            HumanMessage(content=f"""Questions and Student Answers:
{json.dumps(qa_pairs, indent=2)}"""),
        ])
        result = parse_llm_json(response.content)
        logger.info("EVAL agent parsed result: score=%s/%s", result.get("total_score"), result.get("total_marks"))
    except Exception as e:
        logger.error("EVAL agent LLM call or parse failed: %s", e, exc_info=True)
        result = {"evaluations": {}, "total_score": 0, "total_marks": 0, "percentage": 0}

    return {
        "evaluations": result.get("evaluations", {}),
        "total_score": result.get("total_score", 0),
        "total_marks": result.get("total_marks", 0),
        "percentage": result.get("percentage", 0),
    }
