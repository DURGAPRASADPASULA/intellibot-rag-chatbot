"""Runs the RAGAS evaluation suite on sample_docs/ and writes reports/ragas_report.{json,md}."""

from __future__ import annotations

import json
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from src.config import get_settings  # noqa: E402
from src.embeddings import EmbeddingEngine  # noqa: E402
from src.evaluation import run_evaluation  # noqa: E402
from src.ingestion import ingest_path  # noqa: E402
from src.rag_pipeline import RAGPipeline  # noqa: E402
from src.vector_store import VectorStore  # noqa: E402


def main() -> None:
    settings = get_settings()
    embedder = EmbeddingEngine(settings)
    store = VectorStore(settings, embedder)
    store.clear()

    sample_dir = Path(settings.sample_docs_dir)
    for pdf in sorted(sample_dir.glob("*.pdf")):
        res = ingest_path(pdf, chunk_size=settings.chunk_size, chunk_overlap=settings.chunk_overlap)
        if res.error:
            raise RuntimeError(f"Failed to ingest {pdf.name}: {res.error}")
        store.add_chunks(res.chunks)

    pipeline = RAGPipeline(settings, store)
    report = run_evaluation(pipeline)

    reports_dir = Path(settings.reports_dir)
    reports_dir.mkdir(parents=True, exist_ok=True)
    (reports_dir / "ragas_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    s = report["summary"]
    md_lines = [
        "# IntelliBot — RAGAS Evaluation Report",
        "",
        f"> **Framework:** {report['framework']}",
        f"> **Documents Indexed:** `{len(store.list_sources())}` · **Total Chunks:** `{store.count()}`",
        "",
        "## Summary Metrics",
        "",
        "| Metric | Score / Value | Target | Status |",
        "| :--- | :--- | :--- | :--- |",
        f"| **Faithfulness** | `{s['faithfulness']:.3f}` | >= 0.80 | {'PASS' if s['faithfulness'] >= 0.8 else 'REVIEW'} |",
        f"| **Answer Relevancy** | `{s['answer_relevancy']:.3f}` | >= 0.70 | {'PASS' if s['answer_relevancy'] >= 0.7 else 'REVIEW'} |",
        f"| **Context Precision** | `{s['context_precision']:.3f}` | >= 0.75 | {'PASS' if s['context_precision'] >= 0.75 else 'REVIEW'} |",
        f"| **Avg Retrieval Latency** | `{s['avg_retrieval_ms']:.2f} ms` | < 2000 ms | {'PASS' if s['under_2s_constraint_passed'] else 'FAIL'} |",
        f"| **Hallucination Abstention** | `{s['hallucination_abstention_rate']}` | 100% | {'PASS' if s['hallucination_abstention_rate'] == '2/2' else 'REVIEW'} |",
        "",
        "## Case-by-Case Breakdown",
        "",
        "| # | Question | Expected Source | Abstained | Faithfulness | Relevancy | Precision | Retrieval (ms) |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for idx, c in enumerate(report["cases"], start=1):
        exp = c["expected_source"] or "ABSTAIN"
        md_lines.append(
            f"| {idx} | {c['question']} | `{exp}` | `{c['abstained']}` | "
            f"`{c['faithfulness']:.3f}` | `{c['answer_relevancy']:.3f}` | "
            f"`{c['context_precision']:.3f}` | `{c['retrieval_ms']:.2f}` |"
        )

    (reports_dir / "ragas_report.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    print(json.dumps(s, indent=2))


if __name__ == "__main__":
    main()
