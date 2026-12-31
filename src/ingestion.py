"""Document ingestion using PyMuPDF (fitz) for PDFs, UTF-8 TXT loader, and RecursiveCharacterTextSplitter."""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pymupdf as fitz  # PyMuPDF

try:
    from langchain_text_splitters import RecursiveCharacterTextSplitter
except Exception:  # pragma: no cover - fallback if langchain package is absent
    RecursiveCharacterTextSplitter = None  # type: ignore[assignment]


@dataclass
class TextChunk:
    chunk_id: str
    text: str
    source: str
    page: int
    chunk_index: int
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class IngestionResult:
    source: str
    pages_parsed: int
    chunks: list[TextChunk]
    warnings: list[str]
    error: str | None = None


def _clean_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _fallback_split(text: str, chunk_size: int, chunk_overlap: int) -> list[str]:
    """Deterministic recursive splitter mirroring LangChain's separator hierarchy."""
    if len(text) <= chunk_size:
        return [text] if text.strip() else []
    separators = ["\n\n", "\n", ". ", " ", ""]
    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(len(text), start + chunk_size)
        if end < len(text):
            split_at = -1
            for sep in separators:
                if not sep:
                    continue
                pos = text.rfind(sep, start + int(chunk_size * 0.45), end)
                if pos != -1:
                    split_at = pos + len(sep)
                    break
            if split_at != -1:
                end = split_at
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(text):
            break
        start = max(start + 1, end - chunk_overlap)
    return chunks


def split_text_recursive(text: str, chunk_size: int = 600, chunk_overlap: int = 100) -> list[str]:
    """Split text using LangChain RecursiveCharacterTextSplitter when available."""
    cleaned = _clean_text(text)
    if not cleaned:
        return []
    if RecursiveCharacterTextSplitter is not None:
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ". ", "; ", " ", ""],
            length_function=len,
        )
        return [c.strip() for c in splitter.split_text(cleaned) if c.strip()]
    return _fallback_split(cleaned, chunk_size, chunk_overlap)


def _make_chunk_id(source: str, page: int, idx: int, text: str) -> str:
    digest = hashlib.sha1(f"{source}:{page}:{idx}:{text[:120]}".encode("utf-8")).hexdigest()[:10]
    safe_src = re.sub(r"[^a-zA-Z0-9_-]+", "_", Path(source).stem)[:28]
    return f"{safe_src}_p{page}_c{idx}_{digest}"


def ingest_bytes(
    filename: str,
    data: bytes,
    chunk_size: int = 600,
    chunk_overlap: int = 100,
) -> IngestionResult:
    """Safely parse PDF (via PyMuPDF/fitz) or TXT/MD bytes into overlapping chunks without crashing."""
    ext = Path(filename).suffix.lower()
    warnings: list[str] = []

    if not data:
        return IngestionResult(
            source=filename,
            pages_parsed=0,
            chunks=[],
            warnings=[],
            error=f"File '{filename}' is empty (0 bytes).",
        )

    pages: list[tuple[int, str]] = []

    if ext == ".pdf":
        doc = None
        try:
            doc = fitz.open(stream=data, filetype="pdf")
            if doc.needs_pass:
                return IngestionResult(
                    source=filename,
                    pages_parsed=0,
                    chunks=[],
                    warnings=[],
                    error=f"PDF '{filename}' is password-protected/encrypted and cannot be parsed.",
                )
            for page_idx in range(len(doc)):
                try:
                    page_text = doc.load_page(page_idx).get_text("text")
                    cleaned = _clean_text(page_text)
                    if cleaned:
                        pages.append((page_idx + 1, cleaned))
                    else:
                        warnings.append(f"Page {page_idx + 1} contained no extractable text (possibly scanned image).")
                except Exception as exc:
                    warnings.append(f"Skipped page {page_idx + 1} due to parse error: {exc}")
        except Exception as exc:
            return IngestionResult(
                source=filename,
                pages_parsed=0,
                chunks=[],
                warnings=warnings,
                error=f"Could not parse PDF '{filename}': {exc}",
            )
        finally:
            if doc is not None:
                try:
                    doc.close()
                except Exception:
                    pass

        if not pages:
            return IngestionResult(
                source=filename,
                pages_parsed=0,
                chunks=[],
                warnings=warnings,
                error=f"No readable text was found in PDF '{filename}'.",
            )

    elif ext in {".txt", ".md"}:
        try:
            decoded = data.decode("utf-8")
        except UnicodeDecodeError:
            decoded = data.decode("latin-1", errors="replace")
            warnings.append(f"Decoded '{filename}' using latin-1 fallback (non-UTF-8 bytes detected).")
        cleaned = _clean_text(decoded)
        if not cleaned:
            return IngestionResult(
                source=filename,
                pages_parsed=0,
                chunks=[],
                warnings=warnings,
                error=f"Text file '{filename}' contains no readable text.",
            )
        pages.append((1, cleaned))
    else:
        return IngestionResult(
            source=filename,
            pages_parsed=0,
            chunks=[],
            warnings=[],
            error=f"Unsupported file type '{ext}'. Upload PDF, TXT, or MD files.",
        )

    all_chunks: list[TextChunk] = []
    global_idx = 1
    for page_num, page_text in pages:
        splits = split_text_recursive(page_text, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
        for piece in splits:
            all_chunks.append(
                TextChunk(
                    chunk_id=_make_chunk_id(filename, page_num, global_idx, piece),
                    text=piece,
                    source=filename,
                    page=page_num,
                    chunk_index=global_idx,
                    metadata={
                        "source": filename,
                        "page": page_num,
                        "chunk_index": global_idx,
                        "char_count": len(piece),
                    },
                )
            )
            global_idx += 1

    return IngestionResult(
        source=filename,
        pages_parsed=len(pages),
        chunks=all_chunks,
        warnings=warnings,
        error=None,
    )


def ingest_path(
    file_path: str | Path,
    chunk_size: int = 600,
    chunk_overlap: int = 100,
) -> IngestionResult:
    p = Path(file_path)
    try:
        data = p.read_bytes()
    except Exception as exc:
        return IngestionResult(
            source=p.name,
            pages_parsed=0,
            chunks=[],
            warnings=[],
            error=f"Failed to read '{p.name}': {exc}",
        )
    return ingest_bytes(p.name, data, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
