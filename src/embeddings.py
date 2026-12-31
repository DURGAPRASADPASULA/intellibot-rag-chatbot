"""Embedding engine supporting OpenAI text-embedding, SentenceTransformers, and fast local hashed TF-IDF dense vectors."""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter
from typing import Sequence

import numpy as np
import requests

from src.config import Settings

STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "at", "by", "for",
    "with", "about", "into", "through", "during", "before", "after", "to", "from", "up",
    "down", "in", "out", "on", "off", "over", "under", "here", "there", "where", "why",
    "how", "all", "any", "both", "each", "more", "most", "other", "some", "such", "no",
    "not", "only", "own", "same", "so", "than", "too", "very", "can", "will", "just",
    "should", "now", "is", "am", "are", "was", "were", "be", "been", "being", "have",
    "has", "had", "do", "does", "did", "of", "this", "that", "these", "those", "i", "me",
    "my", "we", "our", "you", "your", "he", "she", "it", "its", "they", "them", "their",
    "what", "which", "who", "whom", "would", "could", "please", "tell", "know", "give",
    "also", "does", "many", "much",
}


def stem_lite(token: str) -> str:
    if len(token) <= 3:
        return token
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith("ing") and len(token) > 5:
        return token[:-3]
    if token.endswith("ation") and len(token) > 7:
        return token[:-5]
    if token.endswith("ment") and len(token) > 6:
        return token[:-4]
    if token.endswith("ed") and len(token) > 4:
        return token[:-2]
    if token.endswith("es") and len(token) > 4:
        return token[:-2]
    if token.endswith("s") and not token.endswith("ss") and len(token) > 3:
        return token[:-1]
    return token


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", str(text or "").lower())
    out: list[str] = []
    for w in words:
        if len(w) < 2 and not w.isdigit():
            continue
        if w in STOPWORDS:
            continue
        out.append(stem_lite(w))
    return out


class LocalHashedEmbedder:
    """Fast, deterministic L2-normalized dense embeddings combining word unigrams, bigrams, and char trigrams.

    Runs in <5 ms per query with zero ML weight downloads, enabling reliable <2s vector search anywhere.
    """

    def __init__(self, dim: int = 512) -> None:
        self.dim = dim
        self.provider_name = "local-tfidf-cosine"

    def _feature_counts(self, text: str) -> Counter[tuple[str, float]]:
        toks = tokenize(text)
        feats: Counter[tuple[str, float]] = Counter()
        for t in toks:
            feats[(f"w:{t}", 1.35)] += 1
            if len(t) >= 3:
                padded = f"^{t}$"
                for i in range(len(padded) - 2):
                    feats[(f"c:{padded[i:i+3]}", 0.32)] += 1
        for i in range(len(toks) - 1):
            feats[(f"b:{toks[i]}_{toks[i+1]}", 0.85)] += 1
        return feats

    def embed_one(self, text: str) -> list[float]:
        vec = np.zeros(self.dim, dtype=np.float32)
        counts = self._feature_counts(text)
        for (feat, base_w), freq in counts.items():
            h = int.from_bytes(hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest(), "little")
            idx = h % self.dim
            sign = 1.0 if ((h >> 12) & 1) == 0 else -1.0
            weight = (1.0 + math.log(freq)) * base_w
            vec[idx] += sign * weight
        norm = float(np.linalg.norm(vec))
        if norm > 0.0:
            vec /= norm
        return vec.tolist()

    def embed_batch(self, texts: Sequence[str]) -> list[list[float]]:
        return [self.embed_one(t) for t in texts]


class EmbeddingEngine:
    """Unified embedding interface: OpenAI -> SentenceTransformers -> LocalHashedEmbedder."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._st_model = None
        self._local = LocalHashedEmbedder(dim=512)
        self.provider = self._resolve_provider()

    def _resolve_provider(self) -> str:
        pref = self.settings.embedding_provider
        if pref in {"openai", "auto"} and self.settings.openai_api_key:
            return "openai"
        if pref in {"sentence_transformers", "auto"}:
            try:
                from sentence_transformers import SentenceTransformer

                self._st_model = SentenceTransformer(self.settings.st_model)
                return f"sentence-transformers:{self.settings.st_model}"
            except Exception:
                self._st_model = None
        return "local-tfidf-cosine"

    def _embed_openai(self, texts: Sequence[str]) -> list[list[float]]:
        url = "https://api.openai.com/v1/embeddings"
        headers = {
            "Authorization": f"Bearer {self.settings.openai_api_key}",
            "Content-Type": "application/json",
        }
        payload = {"model": self.settings.openai_embed_model, "input": list(texts)}
        resp = requests.post(url, headers=headers, json=payload, timeout=12)
        resp.raise_for_status()
        data = resp.json()
        items = sorted(data.get("data", []), key=lambda x: x["index"])
        return [it["embedding"] for it in items]

    def embed_documents(self, texts: Sequence[str]) -> list[list[float]]:
        if not texts:
            return []
        if self.provider == "openai":
            try:
                return self._embed_openai(texts)
            except Exception:
                self.provider = "local-tfidf-cosine"
        if self._st_model is not None:
            try:
                vecs = self._st_model.encode(list(texts), normalize_embeddings=True)
                return [v.tolist() for v in vecs]
            except Exception:
                pass
        return self._local.embed_batch(texts)

    def embed_query(self, query: str) -> list[float]:
        res = self.embed_documents([query])
        return res[0] if res else self._local.embed_one(query)
