from abc import ABC, abstractmethod
import json
from typing import Dict, Any, Optional
from app.schemas.air_quality import NormalizedAirObservation
from app.schemas.plan import HouseholdProfile, StructuredSafetyGuidance


def parse_llm_json_response(raw_text: str) -> Dict[str, Any]:
    """
    Strips optional markdown code fences (```json ... ```) from LLM output
    and parses the resulting JSON object. Raises ValueError/JSONDecodeError
    if empty or malformed.
    """
    if not isinstance(raw_text, str) or not raw_text.strip():
        raise ValueError("LLM response content is empty.")
    content = raw_text.strip()
    if content.startswith("```"):
        lines = content.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        content = "\n".join(lines).strip()
    if not content:
        raise ValueError("LLM response content is empty after fence stripping.")
    parsed = json.loads(content)
    if not isinstance(parsed, dict):
        raise ValueError("LLM JSON response must be an object.")
    return parsed


class AIProvider(ABC):
    """Abstract interface that Groq and Gemini AI providers must implement."""

    @abstractmethod
    async def generate_plan_json(
        self,
        observation: NormalizedAirObservation,
        profile: HouseholdProfile,
        safety_guidance: StructuredSafetyGuidance
    ) -> Optional[Dict[str, Any]]:
        """
        Sends structured prompt context to LLM and returns parsed JSON dictionary.
        Returns None if request fails, times out, or returns invalid format.
        """
        pass
