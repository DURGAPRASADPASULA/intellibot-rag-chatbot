"""Multi-turn conversation memory wrapping LangChain ConversationBufferMemory with query reformulation."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from src.embeddings import tokenize

try:
    from langchain.memory import ConversationBufferMemory
except Exception:  # pragma: no cover - lightweight fallback when full langchain isn't installed
    ConversationBufferMemory = None  # type: ignore[assignment]

FOLLOW_UP_PATTERN = re.compile(
    r"\b(it|its|that|this|they|them|their|those|there|more|else|also|"
    r"what about|how long|how many|how much|when is|where is|can i|is it|are they|does it)\b",
    re.IGNORECASE,
)


@dataclass
class SimpleBufferMemory:
    """Minimal compatible buffer matching LangChain ConversationBufferMemory API."""

    messages: list[dict[str, str]] = field(default_factory=list)

    def save_context(self, inputs: dict[str, Any], outputs: dict[str, Any]) -> None:
        user_text = str(inputs.get("input", "")).strip()
        bot_text = str(outputs.get("output", "")).strip()
        if user_text:
            self.messages.append({"role": "user", "content": user_text})
        if bot_text:
            self.messages.append({"role": "assistant", "content": bot_text})

    def clear(self) -> None:
        self.messages.clear()

    def load_memory_variables(self, _: dict[str, Any]) -> dict[str, list[dict[str, str]]]:
        return {"history": list(self.messages)}


class ChatMemoryManager:
    """Maintains multi-turn buffer memory and expands elliptical follow-up queries."""

    def __init__(self) -> None:
        if ConversationBufferMemory is not None:
            self._backend = ConversationBufferMemory(return_messages=True, memory_key="history")
            self.backend_name = "LangChain ConversationBufferMemory"
        else:
            self._backend = SimpleBufferMemory()
            self.backend_name = "ConversationBufferMemory (Session)"
        self._turns: list[dict[str, str]] = []
        self._last_entities: list[str] = []

    def add_exchange(self, user_query: str, assistant_answer: str, entities: list[str] | None = None) -> None:
        self._turns.append({"role": "user", "content": user_query})
        self._turns.append({"role": "assistant", "content": assistant_answer})
        try:
            self._backend.save_context({"input": user_query}, {"output": assistant_answer})
        except Exception:
            pass
        if entities:
            self._last_entities = entities[:6]
        else:
            self._last_entities = tokenize(user_query)[:6]

    def get_history(self, max_messages: int = 8) -> list[dict[str, str]]:
        return self._turns[-max_messages:]

    def get_formatted_history(self, max_messages: int = 6) -> str:
        lines = []
        for msg in self.get_history(max_messages):
            prefix = "User" if msg["role"] == "user" else "Assistant"
            lines.append(f"{prefix}: {msg['content'][:400]}")
        return "\n".join(lines)

    def reformulate_query(self, raw_query: str) -> tuple[str, bool, list[str]]:
        """Rewrite follow-up queries with prior turn keywords when context is needed."""
        q = raw_query.strip()
        q_toks = tokenize(q)
        is_followup = bool(self._turns) and (len(q_toks) <= 4 or bool(FOLLOW_UP_PATTERN.search(q)))
        if not is_followup:
            return q, False, []

        context_terms: list[str] = []
        for t in self._last_entities:
            if t not in q_toks and t not in context_terms:
                context_terms.append(t)
        for msg in reversed(self._turns[-4:]):
            if msg["role"] == "user":
                for t in tokenize(msg["content"]):
                    if t not in q_toks and t not in context_terms:
                        context_terms.append(t)
                    if len(context_terms) >= 5:
                        break
            if len(context_terms) >= 5:
                break

        if not context_terms:
            return q, False, []
        rewritten = f"{q} {' '.join(context_terms)}"
        return rewritten, True, context_terms

    def clear(self) -> None:
        self._turns.clear()
        self._last_entities.clear()
        try:
            self._backend.clear()
        except Exception:
            pass
