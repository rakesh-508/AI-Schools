"""PLAN Agent — AI Lesson Plan Generator."""

import json
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_creative_llm, parse_llm_json
from app.agents.state import ContentState


async def generate_lesson_node(state: ContentState) -> dict:
    """Generate a full structured lesson plan from parsed content."""
    llm = get_creative_llm()
    response = await llm.ainvoke([
        SystemMessage(content="""You are PLAN, an expert lesson plan generator for school teachers.
Generate a complete, ready-to-use lesson plan with:

1. title: lesson title
2. objectives: list of 3-5 learning objectives (what students will know/do)
3. warmup_activity: a 5-minute warm-up activity
4. explanation: main teaching content with analogies and examples
5. activities: list of class activities [{name, description, duration_min}]
6. time_allocation: {warmup: min, explanation: min, activity: min, review: min}
7. differentiation: {
     weak: "simplified approach for struggling students",
     average: "standard approach",
     advanced: "extension activities for advanced students"
   }
8. exit_ticket: list of 2 quick assessment questions [{question, expected_answer}]

Return ONLY valid JSON matching this structure, no markdown."""),
        HumanMessage(content=f"""Subject: {state.get('subject', '')}
Grade: {state.get('grade', '')}
Key Concepts: {json.dumps(state.get('concepts', []))}
Key Vocabulary: {json.dumps(state.get('key_vocabulary', []))}

Content Summary:
{state['extracted_text'][:6000]}"""),
    ])
    try:
        lesson = parse_llm_json(response.content)
    except (json.JSONDecodeError, ValueError):
        lesson = {"title": "Failed to generate", "objectives": [], "activities": []}

    return {
        "lesson": lesson,
        "current_step": "lesson_generated",
    }
