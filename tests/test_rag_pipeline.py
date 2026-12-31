"""Unit & integration tests for IntelliBot RAG pipeline, PDF error handling, memory, and latency."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from src.config import Settings  # noqa: E402
from src.embeddings import EmbeddingEngine  # noqa: E402
from src.ingestion import ingest_bytes, ingest_path  # noqa: E402
from src.memory import ChatMemoryManager  # noqa: E402
from src.rag_pipeline import RAGPipeline  # noqa: E402
from src.vector_store import VectorStore  # noqa: E402


class TestIntelliBotRAG(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.settings = Settings(
            llm_provider="local",
            embedding_provider="local",
            vector_store_backend="local",
            chroma_persist_dir=str(Path(self.tmp.name) / "chroma"),
            local_store_dir=str(Path(self.tmp.name) / "store"),
        )
        self.embedder = EmbeddingEngine(self.settings)
        self.store = VectorStore(self.settings, self.embedder)
        for pdf in sorted((BASE_DIR / "sample_docs").glob("*.pdf")):
            res = ingest_path(pdf, self.settings.chunk_size, self.settings.chunk_overlap)
            self.assertIsNone(res.error, f"Failed parsing {pdf.name}: {res.error}")
            self.store.add_chunks(res.chunks)
        self.pipeline = RAGPipeline(self.settings, self.store)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_corrupted_and_empty_pdf_handled_gracefully(self) -> None:
        corrupt = ingest_bytes("broken.pdf", b"%PDF-NOT-A-VALID-FILE-XYZ")
        self.assertIsNotNone(corrupt.error)
        self.assertEqual(len(corrupt.chunks), 0)

        empty = ingest_bytes("empty.pdf", b"")
        self.assertIsNotNone(empty.error)
        self.assertEqual(len(empty.chunks), 0)

        bad_ext = ingest_bytes("script.exe", b"binary")
        self.assertIsNotNone(bad_ext.error)

    def test_txt_ingestion_and_retrieval(self) -> None:
        txt = ingest_bytes("custom_note.txt", b"Project Atlas launch window is scheduled for October 15, 2027 in Berlin.")
        self.assertIsNone(txt.error)
        self.store.add_chunks(txt.chunks)
        resp = self.pipeline.answer("When is Project Atlas launching?")
        self.assertFalse(resp.abstained)
        self.assertTrue(any(s.source == "custom_note.txt" for s in resp.sources))

    def test_multi_turn_memory_reformulation(self) -> None:
        mem = ChatMemoryManager()
        r1 = self.pipeline.answer("Tell me about paid annual leave in the HR handbook.", memory=mem)
        self.assertFalse(r1.abstained)
        r2 = self.pipeline.answer("How many days of it can carry over?", memory=mem)
        self.assertTrue(r2.used_memory)
        self.assertFalse(r2.abstained)
        self.assertIn("leave", r2.rewritten_query.lower())

    def test_hallucination_abstention_on_unknown_query(self) -> None:
        resp = self.pipeline.answer("Who won the 1998 FIFA World Cup final and what was the score?")
        self.assertTrue(resp.abstained)
        self.assertIn("could not find", resp.answer.lower())

    def test_retrieval_under_two_seconds(self) -> None:
        resp = self.pipeline.answer("How are customer documents encrypted at rest and in transit?")
        self.assertLess(resp.retrieval_ms, 2000.0)
        self.assertFalse(resp.abstained)
        self.assertEqual(resp.sources[0].source, "04_security_nda_policy.pdf")


if __name__ == "__main__":
    unittest.main()
