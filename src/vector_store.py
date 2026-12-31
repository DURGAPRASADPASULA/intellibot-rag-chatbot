"""Persistent vector store using ChromaDB (cosine distance) with lightweight NumPy JSON fallback."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from src.config import Settings
from src.embeddings import EmbeddingEngine, tokenize
from src.ingestion import TextChunk


@dataclass
class RetrievedChunk:
    chunk_id: str
    text: str
    source: str
    page: int
    score: float
    cosine_score: float
    lexical_score: float
    metadata: dict[str, Any]


class VectorStore:
    """Manages persistent embeddings and top-K cosine similarity retrieval."""

    def __init__(self, settings: Settings, embedder: EmbeddingEngine) -> None:
        self.settings = settings
        self.embedder = embedder
        self.backend = "local"
        self._chroma_client = None
        self._collection = None
        self._records: list[dict[str, Any]] = []
        self._local_file = Path(settings.local_store_dir) / "vectors.json"

        self._init_backend()

    def _init_backend(self) -> None:
        want_chroma = self.settings.vector_store_backend in {"auto", "chroma"}
        if want_chroma:
            try:
                import chromadb

                Path(self.settings.chroma_persist_dir).mkdir(parents=True, exist_ok=True)
                self._chroma_client = chromadb.PersistentClient(path=self.settings.chroma_persist_dir)
                self._collection = self._chroma_client.get_or_create_collection(
                    name=self.settings.chroma_collection,
                    metadata={"hnsw:space": "cosine"},
                )
                self.backend = "chromadb"
                return
            except Exception:
                self._chroma_client = None
                self._collection = None

        self.backend = "persistent-cosine-store"
        self._load_local()

    def _load_local(self) -> None:
        if self._local_file.exists():
            try:
                raw = json.loads(self._local_file.read_text(encoding="utf-8"))
                if isinstance(raw, list):
                    self._records = raw
            except Exception:
                self._records = []

    def _save_local(self) -> None:
        self._local_file.parent.mkdir(parents=True, exist_ok=True)
        self._local_file.write_text(json.dumps(self._records), encoding="utf-8")

    def add_chunks(self, chunks: list[TextChunk]) -> int:
        if not chunks:
            return 0
        texts = [c.text for c in chunks]
        embeddings = self.embedder.embed_documents(texts)

        if self.backend == "chromadb" and self._collection is not None:
            ids = [c.chunk_id for c in chunks]
            metadatas = [c.metadata for c in chunks]
            self._collection.upsert(ids=ids, documents=texts, embeddings=embeddings, metadatas=metadatas)
            return len(chunks)

        existing = {r["chunk_id"]: i for i, r in enumerate(self._records)}
        for chunk, emb in zip(chunks, embeddings):
            rec = {
                "chunk_id": chunk.chunk_id,
                "text": chunk.text,
                "source": chunk.source,
                "page": chunk.page,
                "metadata": chunk.metadata,
                "embedding": emb,
            }
            if chunk.chunk_id in existing:
                self._records[existing[chunk.chunk_id]] = rec
            else:
                self._records.append(rec)
        self._save_local()
        return len(chunks)

    def clear(self) -> None:
        if self.backend == "chromadb" and self._chroma_client is not None:
            try:
                self._chroma_client.delete_collection(self.settings.chroma_collection)
            except Exception:
                pass
            self._collection = self._chroma_client.get_or_create_collection(
                name=self.settings.chroma_collection,
                metadata={"hnsw:space": "cosine"},
            )
            return
        self._records = []
        self._save_local()

    def list_sources(self) -> list[dict[str, Any]]:
        counts: dict[str, dict[str, Any]] = {}
        if self.backend == "chromadb" and self._collection is not None:
            res = self._collection.get(include=["metadatas"])
            metas = res.get("metadatas") or []
        else:
            metas = [r.get("metadata", {}) for r in self._records]

        for m in metas:
            src = str(m.get("source", "unknown"))
            entry = counts.setdefault(src, {"source": src, "chunks": 0, "pages": set()})
            entry["chunks"] += 1
            entry["pages"].add(int(m.get("page", 1)))

        return sorted(
            [
                {"source": v["source"], "chunks": v["chunks"], "pages": len(v["pages"])}
                for v in counts.values()
            ],
            key=lambda x: x["source"].lower(),
        )

    def count(self) -> int:
        if self.backend == "chromadb" and self._collection is not None:
            return int(self._collection.count())
        return len(self._records)

    def _lexical_overlap(self, query: str, text: str) -> float:
        q_toks = set(tokenize(query))
        if not q_toks:
            return 0.0
        d_toks = set(tokenize(text))
        hits = len(q_toks & d_toks)
        if hits == 0:
            return 0.0
        return hits / math.sqrt(len(q_toks) * max(1.0, len(d_toks) * 0.15))

    def similarity_search(self, query: str, top_k: int = 4) -> list[RetrievedChunk]:
        if not query.strip() or self.count() == 0:
            return []

        q_emb = np.array(self.embedder.embed_query(query), dtype=np.float32)
        q_norm = float(np.linalg.norm(q_emb))
        if q_norm > 0:
            q_emb /= q_norm

        candidates: list[RetrievedChunk] = []

        if self.backend == "chromadb" and self._collection is not None:
            n_results = min(max(top_k * 2, top_k), self.count())
            res = self._collection.query(
                query_embeddings=[q_emb.tolist()],
                n_results=n_results,
                include=["documents", "metadatas", "distances"],
            )
            docs = (res.get("documents") or [[]])[0]
            metas = (res.get("metadatas") or [[]])[0]
            dists = (res.get("distances") or [[]])[0]
            ids = (res.get("ids") or [[]])[0]
            for cid, doc_text, meta, dist in zip(ids, docs, metas, dists):
                cosine = max(0.0, min(1.0, 1.0 - float(dist)))
                lex = min(1.0, self._lexical_overlap(query, doc_text) * 0.65)
                combined = min(1.0, cosine * 0.72 + lex * 0.28)
                candidates.append(
                    RetrievedChunk(
                        chunk_id=cid,
                        text=doc_text,
                        source=str(meta.get("source", "unknown")),
                        page=int(meta.get("page", 1)),
                        score=round(combined, 4),
                        cosine_score=round(cosine, 4),
                        lexical_score=round(lex, 4),
                        metadata=meta,
                    )
                )
        else:
            for rec in self._records:
                emb = np.array(rec["embedding"], dtype=np.float32)
                if emb.shape != q_emb.shape:
                    continue
                d_norm = float(np.linalg.norm(emb))
                cosine = float(np.dot(q_emb, emb) / d_norm) if d_norm > 0 else 0.0
                cosine = max(0.0, min(1.0, cosine))
                lex = min(1.0, self._lexical_overlap(query, rec["text"]) * 0.65)
                combined = min(1.0, cosine * 0.68 + lex * 0.32)
                candidates.append(
                    RetrievedChunk(
                        chunk_id=rec["chunk_id"],
                        text=rec["text"],
                        source=rec["source"],
                        page=int(rec["page"]),
                        score=round(combined, 4),
                        cosine_score=round(cosine, 4),
                        lexical_score=round(lex, 4),
                        metadata=rec.get("metadata", {}),
                    )
                )

        candidates.sort(key=lambda c: c.score, reverse=True)
        return candidates[:top_k]
