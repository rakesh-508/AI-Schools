"""COACH Agent — Real-time feedback agent."""

import json
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_creative_llm


async def generate_feedback(student_name: str, question_text: str, student_answer: str,
                            correct_answer: str, score: int, max_score: int) -> str:
    """Generate encouraging, contextual feedback for a single question."""
    llm = get_creative_llm()
    response = await llm.ainvoke([
        SystemMessage(content="""You are COACH, a supportive and encouraging AI tutor.
Give brief, personalized feedback to a student about their answer.
- If correct: celebrate and reinforce the concept.
- If partially correct: acknowledge what's right, gently correct what's wrong.
- If wrong: be encouraging, explain the right answer simply, suggest how to remember it.
Keep feedback under 3 sentences. Be warm and age-appropriate."""),
        HumanMessage(content=f"""Student: {student_name}
Question: {question_text}
Student's Answer: {student_answer}
Correct Answer: {correct_answer}
Score: {score}/{max_score}"""),
    ])
    return response.content
