"""VERIFY Agent — Cross-checks question paper quality against source content."""

import json
import logging
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_precise_llm, parse_llm_json
from app.agents.state import ContentState

logger = logging.getLogger(__name__)


async def verify_paper_node(state: ContentState) -> dict:
    """Run AI quality checks on the generated question paper against the source content."""
    llm = get_precise_llm()
    questions = state.get("selected_questions", state.get("questions", []))
    source_text = state.get("extracted_text", "")
    concepts = state.get("concepts", [])
    subject = state.get("subject", "")
    grade = state.get("grade", "")
    logger.info(f"Verifying {len(questions)} questions against source content ({len(source_text)} chars)")

    # Truncate source text to fit context window, keep as much as possible
    max_source_chars = 4000
    source_excerpt = source_text[:max_source_chars] if source_text else "(No source content provided)"

    system_prompt = """You are VERIFY, an expert AI question-paper quality checker.

You will be given:
1. The ORIGINAL SOURCE CONTENT that the questions were generated from.
2. The list of QUESTIONS with their marked correct answers.

Your job is to RIGOROUSLY cross-check every single question against the source content.

For EACH question, check ALL of the following:

== FACTUAL CORRECTNESS ==
- Read the question text and the marked correct_answer.
- Verify the correct_answer is actually true according to the source content.
- If the answer is WRONG or NOT supported by the source content, flag it as severity "error".

== AMBIGUITY ==
- Could the question be interpreted in multiple ways?
- Is the wording unclear or confusing for a student of this grade level?
- If ambiguous, flag as severity "warning".

== OPTIONS CHECK (MCQ / True-False) ==
- For MCQs: Are any two options too similar or practically identical?
- For MCQs: Is the correct option clearly the best answer, or could another option also be correct?
- For True/False: Does the statement clearly match what the source says?
- If options are problematic, flag as severity "warning" or "error".

== CONTENT DEVIATION ==
- Does the question ask about something NOT covered in the source content?
- Does the question introduce facts or claims that are not in the source material?
- If the question deviates from the source, flag as severity "error".

== DUPLICATES ==
- Do any two questions test the exact same concept in the same way?
- If duplicated, flag as severity "warning".

== DIFFICULTY & MARKS ==
- Are the marks reasonable for the question difficulty and type?
- Flag as severity "warning" if marks seem unfair.

Return a JSON object with EXACTLY this structure:
{
  "verified_correct": <number of questions where the answer is confirmed correct by the source>,
  "flagged": <number of questions with at least one issue>,
  "flags": [
    {
      "question_index": <0-based index>,
      "issue": "<clear description of the problem>",
      "severity": "error" or "warning",
      "suggestion": "<how to fix it>"
    }
  ],
  "topic_coverage_pct": <estimated percentage of source topics covered by the paper>,
  "marks_balance": "Excellent" or "Good" or "Needs adjustment",
  "overall_quality": "Ready" or "Needs review"
}

Rules:
- Be STRICT. If you are not 100% sure an answer is correct from the source, flag it.
- Every flag MUST have a clear issue description and a concrete suggestion.
- Return ONLY valid JSON, no markdown fences, no extra text."""

    # Build the questions summary with index numbers for clear reference
    q_lines = []
    for i, q in enumerate(questions):
        q_line = f"Q{i} [{q.get('type','?')}] ({q.get('difficulty','?')}, {q.get('marks','?')} marks)\n"
        q_line += f"  Text: {q.get('text','')}\n"
        if q.get('options'):
            q_line += f"  Options: {json.dumps(q['options'])}\n"
        q_line += f"  Correct Answer: {q.get('correct_answer','')}\n"
        q_line += f"  Topic: {q.get('topic','')}"
        q_lines.append(q_line)

    human_msg = f"""=== SOURCE CONTENT (this is the GROUND TRUTH) ===
{source_excerpt}

=== METADATA ===
Subject: {subject}
Grade: {grade}
Key Concepts from source: {json.dumps(concepts)}

=== QUESTIONS TO VERIFY ({len(questions)} total) ===
{chr(10).join(q_lines)}

Now cross-check EVERY question against the source content above. Be thorough and strict."""

    response = await llm.ainvoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=human_msg),
    ])

    try:
        result = parse_llm_json(response.content)
        logger.info(f"Verify result: correct={result.get('verified_correct')}, flagged={result.get('flagged')}, flags={len(result.get('flags', []))}")
    except (json.JSONDecodeError, ValueError) as e:
        logger.warning(f"Failed to parse verification JSON: {e}. Raw: {response.content[:500]}")
        result = {
            "verified_correct": 0,
            "flagged": len(questions),
            "flags": [{"question_index": 0, "issue": "AI verification parse error — please re-verify", "severity": "warning", "suggestion": "Click re-verify to try again"}],
            "topic_coverage_pct": 0,
            "marks_balance": "Unknown — parse error",
            "overall_quality": "Needs review",
        }

    return {
        "verification_result": result,
        "flags": result.get("flags", []),
        "current_step": "paper_verified",
    }
