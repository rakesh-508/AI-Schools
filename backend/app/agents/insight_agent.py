"""INSIGHT Agent — Dashboard analytics and recommendations."""

import json
from langchain_core.messages import SystemMessage, HumanMessage
from app.agents.llm import get_llm, parse_llm_json


async def generate_dashboard_insights(
    class_data: dict, question_analysis: list[dict], subject: str, grade: str
) -> dict:
    """Generate AI insights and reteach recommendations from class performance data."""
    llm = get_llm(temperature=0.2)
    response = await llm.ainvoke([
        SystemMessage(content="""You are INSIGHT, an AI analytics agent for teachers.
Analyze the class performance data and generate actionable insights.

You will receive:
- Class summary with average scores, student-wise performance, and who hasn't submitted
- Question-wise analysis with correct percentages and question text

Generate:
1. insights: a JSON array of plain strings (NOT objects). Each string is one specific observation.
   Example: ["Class average is 25% — well below passing", "Demo Student scored 0% and needs immediate support"]
   Include 4-6 observations covering:
   - Overall class performance summary (mention exact average %)
   - Which students are struggling and need attention (name them)
   - Which questions were hardest and what topics they cover
   - Which questions were easiest — what the class understands well
   - If students haven't submitted yet, note that
   - Pattern observations (e.g., "MCQ questions had higher scores than short answer")

2. reteach_recommendations: list of {topic, reason, suggested_activity, time_needed_min}
   - Focus on questions where <50% students got it right
   - Suggest specific activities (group discussion, peer teaching, practice worksheet, visual aids, etc.)

3. next_lesson_adjustments: list of suggestions for the next class

Be very specific — use student names, question numbers, and exact percentages.
Return ONLY valid JSON with keys: insights, reteach_recommendations, next_lesson_adjustments.
No markdown."""),
        HumanMessage(content=f"""Subject: {subject}, Grade: {grade}

Class Performance Summary:
{json.dumps(class_data, indent=2)}

Question-wise Analysis:
{json.dumps(question_analysis, indent=2)}"""),
    ])
    try:
        result = parse_llm_json(response.content)
    except (json.JSONDecodeError, ValueError):
        result = {"insights": [], "reteach_recommendations": [], "next_lesson_adjustments": []}
    return result


async def generate_parent_brief(
    student_name: str, daily_data: dict, language: str = "English"
) -> dict:
    """Generate a parent-friendly daily brief about their child's day."""
    llm = get_llm(temperature=0.4)
    response = await llm.ainvoke([
        SystemMessage(content=f"""You are BRIDGE, a parent communication AI.
Generate a warm, clear daily summary for a parent about their child's school day.
Language: {language}

Return JSON with:
- summary: 2-3 sentence overview
- achievements: list of things the child did well
- struggles: list of {{topic, suggestion, video_url}} (use placeholder URLs)
- action_for_parent: one specific thing the parent can do tonight
- overall_mood: "Great day!" | "Good progress" | "Needs some attention"

Be positive first, then mention areas for improvement gently.
Return ONLY valid JSON, no markdown."""),
        HumanMessage(content=f"""Student: {student_name}
Daily Performance Data:
{json.dumps(daily_data)}"""),
    ])
    try:
        return parse_llm_json(response.content)
    except (json.JSONDecodeError, ValueError):
        return {"summary": "Summary unavailable", "achievements": [], "struggles": [], "action_for_parent": "", "overall_mood": "Unknown"}
