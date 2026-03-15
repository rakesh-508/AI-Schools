"""Groq LLM configuration via LangChain."""

import re
import json
from langchain_groq import ChatGroq
from app.config import get_settings


def parse_llm_json(text: str):
    """Parse JSON from LLM response, stripping markdown fences if present."""
    cleaned = re.sub(r'^```(?:json)?\s*', '', text.strip())
    cleaned = re.sub(r'```\s*$', '', cleaned.strip())
    return json.loads(cleaned)


def get_llm(temperature: float = 0.3, max_tokens: int = 8192) -> ChatGroq:
    """Get a Groq-backed LLM instance."""
    settings = get_settings()
    return ChatGroq(
        model=settings.GROQ_MODEL,
        api_key=settings.GROQ_API_KEY,
        temperature=temperature,
        max_tokens=max_tokens,
    )


def get_creative_llm() -> ChatGroq:
    """Higher temperature for creative tasks like role-play and mission narratives."""
    return get_llm(temperature=0.7, max_tokens=8192)


def get_precise_llm() -> ChatGroq:
    """Lower temperature for factual tasks like question generation and grading."""
    return get_llm(temperature=0.1, max_tokens=8192)
