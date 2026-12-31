"""Core grounded RAG pipeline: retrieval, strict anti-hallucination prompt, LLM providers, and local extractive fallback."""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from typing import Any

import requests

from src.config import Settings
from src.embeddings import tokenize
from src.memory import ChatMemoryManager
from src.vector_store import RetrievedChunk, VectorStore

STRICT_SYSTEM_PROMPT = """You are IntelliBot, a strictly grounded enterprise document assistant.
RULES (MUST FOLLOW):
1. Answer ONLY using facts explicitly stated in the provided RETRIEVED CONTEXT below.
2. NEVER use outside internet knowledge, assumptions, or training-data facts not present in the context.
3. Cite every factual claim inline using the bracketed source number, e.g., [1], [2].
4. If the retrieved context does not contain enough evidence to answer the question, respond:
   "I could not find that information in the uploaded documents."
5. Keep responses concise, accurate, and clear."""


@dataclass
class RAGResponse:
    answer: str
    sources: list[RetrievedChunk]
    rewritten_query: str
    used_memory: bool
    memory_terms: list[str]
    abstained: bool
    faithfulness_estimate: float
    provider_used: str
    retrieval_ms: float
    generation_ms: float
    total_ms: float
    hallucination_guard: str
    warnings: list[str] = field(default_factory=list)


class RAGPipeline:
    """Connects retrieval, conversation memory, LLM inference, and hallucination checks."""

    def __init__(self, settings: Settings, store: VectorStore) -> None:
        self.settings = settings
        self.store = store

    def _build_context_block(self, chunks: list[RetrievedChunk]) -> str:
        parts = []
        for idx, ch in enumerate(chunks, start=1):
            parts.append(f"[{idx}] Source: {ch.source} (Page {ch.page})\n{ch.text}")
        return "\n\n".join(parts)

    def _call_openai(self, query: str, context_block: str, history_text: str) -> str | None:
        if not self.settings.openai_api_key:
            return None
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.openai_api_key}",
            "Content-Type": "application/json",
        }
        user_content = (
            f"CONVERSATION HISTORY:\n{history_text or '(none)'}\n\n"
            f"RETRIEVED CONTEXT:\n{context_block}\n\n"
            f"USER QUESTION: {query}"
        )
        payload = {
            "model": self.settings.openai_model,
            "temperature": 0.1,
            "max_tokens": 550,
            "messages": [
                {"role": "system", "content": STRICT_SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
        }
        resp = requests.post(url, headers=headers, json=payload, timeout=18)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()

    def _call_huggingface(self, query: str, context_block: str, history_text: str) -> str | None:
        if not self.settings.hf_api_token:
            return None
        url = f"https://api-inference.huggingface.co/models/{self.settings.hf_model}"
        headers = {
            "Authorization": f"Bearer {self.settings.hf_api_token}",
            "Content-Type": "application/json",
        }
        prompt = (
            f"{STRICT_SYSTEM_PROMPT}\n\n"
            f"CONVERSATION HISTORY:\n{history_text or '(none)'}\n\n"
            f"RETRIEVED CONTEXT:\n{context_block}\n\n"
            f"USER QUESTION: {query}\n\nANSWER:"
        )
        payload = {
            "inputs": prompt,
            "parameters": {"max_new_tokens": 450, "temperature": 0.1, "return_full_text": False},
        }
        resp = requests.post(url, headers=headers, json=payload, timeout=22)
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list) and data and isinstance(data[0], dict):
            return str(data[0].get("generated_text", "")).strip() or None
        return None

    def _synthesize_local_grounded(self, query: str, chunks: list[RetrievedChunk]) -> str:
        """Deterministic extractive-grounded answer generator guaranteed zero outside knowledge leakage."""
        q_toks = set(tokenize(query))
        ranked_sentences: list[tuple[float, str, int, str, int]] = []

        for rank, ch in enumerate(chunks, start=1):
            cleaned = re.sub(r"\s+", " ", ch.text).strip()
            sents = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9•\-])", cleaned)
            for s in sents:
                s = s.strip(" -•\t")
                if len(s) < 22:
                    continue
                s_toks = set(tokenize(s))
                overlap = len(q_toks & s_toks)
                score = (overlap * 2.1) + (ch.score * 2.4)
                if s.endswith(":"):
                    score *= 0.65
                ranked_sentences.append((score, s, rank, ch.source, ch.page))

        ranked_sentences.sort(key=lambda x: x[0], reverse=True)

        selected: list[tuple[str, int]] = []
        seen_prefixes: set[str] = set()
        for _, sent, rank, _, _ in ranked_sentences:
            sig = sent[:48].lower()
            if sig in seen_prefixes:
                continue
            seen_prefixes.add(sig)
            if not sent.endswith((".", "!", "?")):
                sent += "."
            selected.append((sent, rank))
            if len(selected) >= 4:
                break

        if not selected:
            snippet = chunks[0].text.strip().replace("\n", " ")[:280]
            return f"From **{chunks[0].source}** (Page {chunks[0].page}):\n\n- {snippet} [1]"

        lead = f"Based strictly on your uploaded documents ({len(chunks)} relevant excerpt{'s' if len(chunks) > 1 else ''}):"
        bullets = "\n".join(f"- {sent} [{rank}]" for sent, rank in selected)
        return f"{lead}\n\n{bullets}"

    def _estimate_faithfulness(self, answer: str, chunks: list[RetrievedChunk]) -> float:
        """Compute token-grounding overlap between generated answer and retrieved context."""
        ans_toks = set(tokenize(answer))
        if not ans_toks:
            return 0.0
        ctx_toks: set[str] = set()
        for ch in chunks:
            ctx_toks.update(tokenize(ch.text))
        # Ignore small UI framing words
        boilerplate = {"base", "strictly", "upload", "document", "relevant", "excerpt", "source", "page", "could", "find", "information"}
        content_toks = ans_toks - boilerplate
        if not content_toks:
            return 1.0
        grounded_count = len(content_toks & ctx_toks)
        return round(min(1.0, grounded_count / max(1, len(content_toks))), 3)

    def answer(
        self,
        user_query: str,
        memory: ChatMemoryManager | None = None,
        top_k: int | None = None,
        threshold: float | None = None,
    ) -> RAGResponse:
        t_start = time.perf_counter()
        k = top_k if top_k is not None else self.settings.top_k
        min_score = threshold if threshold is not None else self.settings.similarity_threshold
        warnings: list[str] = []

        # Step 1: Multi-turn context query reformulation
        if memory is not None:
            rewritten, used_mem, mem_terms = memory.reformulate_query(user_query)
            history_text = memory.get_formatted_history()
        else:
            rewritten, used_mem, mem_terms = user_query.strip(), False, []
            history_text = ""

        # Step 2: Check empty knowledge base
        if self.store.count() == 0:
            total_ms = round((time.perf_counter() - t_start) * 1000, 2)
            return RAGResponse(
                answer="No documents are currently indexed. Please upload PDF or TXT files (or load the sample company PDFs) in the sidebar to begin asking questions.",
                sources=[],
                rewritten_query=rewritten,
                used_memory=used_mem,
                memory_terms=mem_terms,
                abstained=True,
                faithfulness_estimate=1.0,
                provider_used="guard",
                retrieval_ms=0.0,
                generation_ms=0.0,
                total_ms=total_ms,
                hallucination_guard="No indexed documents — abstained safely.",
            )

        # Step 3: Embedding + Cosine Similarity Retrieval
        t_ret = time.perf_counter()
        raw_hits = self.store.similarity_search(rewritten, top_k=k)
        retrieval_ms = round((time.perf_counter() - t_ret) * 1000, 2)

        filtered = [h for h in raw_hits if h.score >= min_score]
        if not filtered:
            total_ms = round((time.perf_counter() - t_start) * 1000, 2)
            best = raw_hits[0].score if raw_hits else 0.0
            msg = (
                "I could not find that information in the uploaded documents.\n\n"
                f"_Hallucination guard activated: highest match score was `{best:.2f}`, "
                f"below the grounding threshold of `{min_score:.2f}`. "
                "I do not answer from outside internet knowledge._"
            )
            if memory is not None:
                memory.add_exchange(user_query, msg, entities=tokenize(user_query)[:4])
            return RAGResponse(
                answer=msg,
                sources=raw_hits[:2],
                rewritten_query=rewritten,
                used_memory=used_mem,
                memory_terms=mem_terms,
                abstained=True,
                faithfulness_estimate=1.0,
                provider_used="hallucination-guard",
                retrieval_ms=retrieval_ms,
                generation_ms=0.0,
                total_ms=total_ms,
                hallucination_guard=f"Blocked low-confidence query (max {best:.2f} < {min_score:.2f})",
            )

        # Step 4: Grounded Generation
        t_gen = time.perf_counter()
        context_block = self._build_context_block(filtered)
        provider_used = "local-grounded"
        answer_text: str | None = None

        pref = self.settings.llm_provider
        if pref in {"auto", "openai"} and self.settings.openai_api_key:
            try:
                answer_text = self._call_openai(user_query, context_block, history_text)
                if answer_text:
                    provider_used = f"openai:{self.settings.openai_model}"
            except Exception as exc:
                warnings.append(f"OpenAI call failed, used local grounded fallback: {exc}")

        if answer_text is None and pref in {"auto", "huggingface"} and self.settings.hf_api_token:
            try:
                answer_text = self._call_huggingface(user_query, context_block, history_text)
                if answer_text:
                    provider_used = f"huggingface:{self.settings.hf_model}"
            except Exception as exc:
                warnings.append(f"HuggingFace call failed, used local grounded fallback: {exc}")

        if not answer_text:
            answer_text = self._synthesize_local_grounded(rewritten, filtered)
            provider_used = "local-grounded"

        generation_ms = round((time.perf_counter() - t_gen) * 1000, 2)
        faithfulness = self._estimate_faithfulness(answer_text, filtered)
        total_ms = round((time.perf_counter() - t_start) * 1000, 2)

        abstained_by_llm = "could not find that information" in answer_text.lower()
        guard_status = (
            "Model abstained (insufficient evidence)"
            if abstained_by_llm
            else f"Grounded ({int(faithfulness * 100)}% context overlap · {len(filtered)} chunks)"
        )

        # Save to multi-turn ConversationBufferMemory
        if memory is not None:
            top_entities = tokenize(f"{user_query} {filtered[0].source}")[:6]
            memory.add_exchange(user_query, answer_text, entities=top_entities)

        return RAGResponse(
            answer=answer_text,
            sources=filtered,
            rewritten_query=rewritten,
            used_memory=used_mem,
            memory_terms=mem_terms,
            abstained=abstained_by_llm,
            faithfulness_estimate=faithfulness,
            provider_used=provider_used,
            retrieval_ms=retrieval_ms,
            generation_ms=generation_ms,
            total_ms=total_ms,
            hallucination_guard=guard_status,
            warnings=warnings,
        )
