import os
from typing import Any
import httpx


class LLMProvider:
    """Multi-provider LLM abstraction with Gemini primary and deterministic fallback."""

    def __init__(self) -> None:
        self.gemini_api_key = os.getenv("GEMINI_API_KEY", "")
        self.gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.openai_api_key = os.getenv("OPENAI_API_KEY", "")
        self.openai_model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    async def generate_text(self, prompt: str, provider: str = "gemini") -> dict[str, Any]:
        if provider == "openai" and self.openai_api_key:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {self.openai_api_key}"},
                    json={
                        "model": self.openai_model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.3,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                return {"provider": "openai", "text": data["choices"][0]["message"]["content"]}

        if self.gemini_api_key:
            try:
                from google import genai  # type: ignore

                client = genai.Client(api_key=self.gemini_api_key)
                response = client.models.generate_content(
                    model=self.gemini_model,
                    contents=prompt,
                )
                if response.text:
                    return {"provider": "gemini", "text": response.text}
            except Exception:
                pass

        return {"provider": "deterministic-fallback", "text": ""}


llm_provider = LLMProvider()
