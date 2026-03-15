"""ATLAS Agent — Learning DNA profiler."""

import json
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_llm, parse_llm_json
from app.agents.state import LearningDNAState


async def update_learning_dna_node(state: LearningDNAState) -> dict:
    """Analyze student performance data to update their Learning DNA profile."""
    llm = get_llm(temperature=0.2)
    response = await llm.ainvoke([
        SystemMessage(content="""You are ATLAS, the Learning DNA profiler for an AI school.
Analyze a student's recent performance data and update their learning profile.

Based on the submission history, determine:
1. learning_style: "visual" | "auditory" | "kinesthetic" | "reading_writing"
2. strengths: list of topics they excel at (>80% correct)
3. weaknesses: list of topics they struggle with (<60% correct)
4. topic_mastery: {topic: mastery_score_0_to_1} for each topic
5. engagement_score: 0-1 based on participation and completion rates
6. preferred_format: "video" | "story" | "diagram" | "audio" | "interactive"
7. career_interests: inferred interests from performance patterns
8. recommendations: list of actionable next steps

Return ONLY valid JSON with these keys, no markdown."""),
        HumanMessage(content=f"""Current Learning DNA:
{json.dumps(state.get('current_dna', {}))}

Recent Submissions (last 10):
{json.dumps(state.get('recent_submissions', [])[:10])}"""),
    ])
    try:
        updated = parse_llm_json(response.content)
    except (json.JSONDecodeError, ValueError):
        updated = state.get("current_dna", {})

    return {
        "updated_dna": updated,
        "recommendations": updated.get("recommendations", []),
    }
