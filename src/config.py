"""Environment configuration loaded securely via python-dotenv."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    llm_provider: str = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    embedding_provider: str = os.getenv("EMBEDDING_PROVIDER", "auto").strip().lower()
    vector_store_backend: str = os.getenv("VECTOR_STORE_BACKEND", "auto").strip().lower()

    openai_api_key: str = os.getenv("OPENAI_API_KEY", "").strip()
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
    openai_embed_model: str = os.getenv("OPENAI_EMBED_MODEL", "text-embedding-3-small").strip()

    hf_api_token: str = os.getenv("HF_API_TOKEN", "").strip()
    hf_model: str = os.getenv("HF_MODEL", "mistralai/Mistral-7B-Instruct-v0.3").strip()
    st_model: str = os.getenv("SENTENCE_TRANSFORMER_MODEL", "all-MiniLM-L6-v2").strip()

    chroma_persist_dir: str = os.getenv("CHROMA_PERSIST_DIR", str(BASE_DIR / "chroma_db"))
    chroma_collection: str = os.getenv("CHROMA_COLLECTION", "intellibot_docs")
    local_store_dir: str = os.getenv("LOCAL_STORE_DIR", str(BASE_DIR / ".local_store"))

    sample_docs_dir: str = str(BASE_DIR / "sample_docs")
    reports_dir: str = str(BASE_DIR / "reports")

    chunk_size: int = int(os.getenv("CHUNK_SIZE", "600"))
    chunk_overlap: int = int(os.getenv("CHUNK_OVERLAP", "100"))
    top_k: int = int(os.getenv("TOP_K", "4"))
    similarity_threshold: float = float(os.getenv("SIMILARITY_THRESHOLD", "0.16"))


def get_settings() -> Settings:
    return Settings()


def detect_active_providers(settings: Settings) -> dict[str, str]:
    """Resolve effective providers cleanly without failing when optional packages/keys are absent."""
    # LLM
    if settings.llm_provider == "openai" and settings.openai_api_key:
        llm = f"openai ({settings.openai_model})"
    elif settings.llm_provider == "huggingface" and settings.hf_api_token:
        llm = f"huggingface ({settings.hf_model})"
    elif settings.llm_provider == "auto":
        if settings.openai_api_key:
            llm = f"openai ({settings.openai_model})"
        elif settings.hf_api_token:
            llm = f"huggingface ({settings.hf_model})"
        else:
            llm = "local-grounded"
    else:
        llm = "local-grounded"

    # Embeddings
    has_st = False
    try:
        import sentence_transformers  # noqa: F401
        has_st = True
    except Exception:
        has_st = False

    if settings.embedding_provider == "openai" and settings.openai_api_key:
        embed = f"openai ({settings.openai_embed_model})"
    elif settings.embedding_provider == "sentence_transformers" and has_st:
        embed = f"sentence-transformers ({settings.st_model})"
    elif settings.embedding_provider == "auto":
        if settings.openai_api_key:
            embed = f"openai ({settings.openai_embed_model})"
        elif has_st:
            embed = f"sentence-transformers ({settings.st_model})"
        else:
            embed = "local-tfidf-cosine"
    else:
        embed = "local-tfidf-cosine"

    # Vector Store
    has_chroma = False
    try:
        import chromadb  # noqa: F401
        has_chroma = True
    except Exception:
        has_chroma = False

    if settings.vector_store_backend == "chroma" and has_chroma:
        vs = "chromadb (persistent)"
    elif settings.vector_store_backend == "auto" and has_chroma:
        vs = "chromadb (persistent)"
    else:
        vs = "persistent-cosine-store"

    return {"llm": llm, "embeddings": embed, "vector_store": vs}
