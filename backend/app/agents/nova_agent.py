"""NOVA Agent — Content parsing and question generation."""

import json
import logging
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_precise_llm, parse_llm_json
from app.agents.state import ContentState

logger = logging.getLogger(__name__)


async def parse_content_node(state: ContentState) -> dict:
    """Extract key concepts, vocabulary, and structure from uploaded content."""
    llm = get_precise_llm()
    response = await llm.ainvoke([
        SystemMessage(content="""You are NOVA, an expert educational content analyzer.
Given the extracted text from a teacher's uploaded material, identify:
1. Key concepts (list of main ideas)
2. Key vocabulary (important terms students must learn)
3. Subject area and relevant grade level topics

Return a JSON object with keys: concepts, key_vocabulary, summary.
Return ONLY valid JSON, no markdown."""),
        HumanMessage(content=f"""Subject: {state.get('subject', 'General')}
Grade: {state.get('grade', '')}

Content:
{state['extracted_text'][:8000]}"""),
    ])
    try:
        parsed = parse_llm_json(response.content)
    except (json.JSONDecodeError, ValueError):
        parsed = {"concepts": [], "key_vocabulary": [], "summary": ""}

    return {
        "concepts": parsed.get("concepts", []),
        "key_vocabulary": parsed.get("key_vocabulary", []),
        "current_step": "content_parsed",
    }


async def generate_questions_node(state: ContentState) -> dict:
    """Generate a question bank from parsed content."""
    llm = get_precise_llm()
    blueprint = state.get("paper_blueprint", {})
    num_q = blueprint.get("num_questions", 20)
    q_types = blueprint.get("question_types", ["mcq", "short_answer", "long_answer", "true_false", "fill_blank"])
    diff_ratio = blueprint.get("difficulty_ratio", {"easy": 30, "medium": 50, "hard": 20})
    teacher_instruction = blueprint.get("teacher_instruction", "")
    type_breakdown = blueprint.get("type_breakdown")  # e.g. {"mcq": 5, "true_false": 5}

    # Build per-type count instructions
    if type_breakdown and isinstance(type_breakdown, dict):
        # Teacher specified exact counts per type (e.g. 5 MCQ + 5 T/F)
        type_distribution = {t: int(c) for t, c in type_breakdown.items() if int(c) > 0}
        num_q = sum(type_distribution.values())
        q_types = list(type_distribution.keys())
    else:
        # No breakdown — split evenly across selected types
        type_count = len(q_types)
        per_type = num_q // type_count if type_count > 0 else num_q
        type_distribution = {t: per_type for t in q_types}
        remainder = num_q - (per_type * type_count)
        if remainder > 0 and q_types:
            type_distribution[q_types[0]] += remainder

    # Build a crystal-clear breakdown string for the LLM
    type_names = {
        "mcq": "Multiple Choice (MCQ)",
        "short_answer": "Short Answer",
        "long_answer": "Long Answer",
        "true_false": "True or False",
        "fill_blank": "Fill in the Blank",
    }
    breakdown_lines = []
    for t, count in type_distribution.items():
        name = type_names.get(t, t)
        breakdown_lines.append(f"- Exactly {count} questions of type \"{t}\" ({name})")
    breakdown_str = "\n".join(breakdown_lines)

    teacher_note = ""
    if teacher_instruction:
        teacher_note = f"\n\nTeacher's instruction: {teacher_instruction}"

    response = await llm.ainvoke([
        SystemMessage(content=f"""You are NOVA, an expert question paper generator for schools.

TASK: Generate exactly {num_q} questions total based on the content provided.

EXACT QUESTION BREAKDOWN (you MUST follow this exactly):
{breakdown_str}

Total: {num_q} questions. Generate EXACTLY this many — no more, no less.

Difficulty distribution: {json.dumps(diff_ratio)}
{teacher_note}

For EACH question, return a JSON object with these fields:
- type: MUST be one of {json.dumps(q_types)}
- text: the question text
- options: array of 4 options (ONLY for type "mcq", set to null for ALL other types)
- correct_answer: the correct answer
- explanation: brief explanation
- difficulty: "easy" or "medium" or "hard"
- marks: integer (mcq=1, fill_blank=1, true_false=1, short_answer=2-3, long_answer=4-5)
- bloom_level: remember/understand/apply/analyze/evaluate/create
- topic: which concept this tests

Return a JSON array of {num_q} question objects. Return ONLY valid JSON, no markdown fences."""),
        HumanMessage(content=f"""Subject: {state.get('subject', '')}
Grade: {state.get('grade', '')}

Key Concepts: {json.dumps(state.get('concepts', []))}

Full Content:
{state['extracted_text'][:8000]}"""),
    ])
    try:
        questions = parse_llm_json(response.content)
        if not isinstance(questions, list):
            questions = [questions] if isinstance(questions, dict) else []

        # Post-filter: remove any questions whose type is NOT in the requested types
        allowed_types = set(q_types)
        filtered = [q for q in questions if str(q.get("type", "")).lower().strip() in allowed_types]
        if filtered:
            questions = filtered

        logger.info(f"Generated {len(questions)} questions (requested {num_q}, breakdown={type_distribution})")
    except (json.JSONDecodeError, ValueError) as e:
        logger.warning(f"Failed to parse questions JSON: {e}. Response length: {len(response.content)}. Tail: {response.content[-200:]}")
        questions = []

    return {
        "questions": questions,
        "current_step": "questions_generated",
    }
