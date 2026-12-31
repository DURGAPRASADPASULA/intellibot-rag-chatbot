"""IntelliBot — Context-Aware RAG Chatbot (Streamlit UI)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import streamlit as st

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from src.config import detect_active_providers, get_settings  # noqa: E402
from src.embeddings import EmbeddingEngine  # noqa: E402
from src.evaluation import run_evaluation  # noqa: E402
from src.ingestion import ingest_bytes, ingest_path  # noqa: E402
from src.memory import ChatMemoryManager  # noqa: E402
from src.rag_pipeline import RAGPipeline  # noqa: E402
from src.vector_store import VectorStore  # noqa: E402

st.set_page_config(
    page_title="IntelliBot — Context-Aware RAG Chatbot",
    page_icon="🤖",
    layout="wide",
    initial_sidebar_state="expanded",
)

CUSTOM_CSS = """
<style>
  .block-container { padding-top: 1.5rem; padding-bottom: 2rem; }
  .ib-hero {
    padding: 1.1rem 1.35rem;
    border-radius: 14px;
    background: linear-gradient(135deg, #101d38 0%, #1d3566 100%);
    color: #f8fafc;
    margin-bottom: 1rem;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .ib-hero h1 { margin: 0 0 0.25rem 0; font-size: 1.6rem; font-weight: 700; color: #ffffff; }
  .ib-hero p { margin: 0; font-size: 0.92rem; color: #cbd5e1; }
  .ib-accent { color: #f5b942; font-weight: 600; }
  .ib-badge {
    display: inline-block;
    font-size: 0.72rem;
    font-family: ui-monospace, SFMono-Regular, monospace;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(15, 118, 110, 0.14);
    color: #0f766e;
    margin-right: 6px;
    margin-bottom: 4px;
  }
  .ib-badge-warn {
    background: rgba(180, 83, 9, 0.14);
    color: #b45309;
  }
  .ib-source-box {
    border: 1px solid rgba(100, 116, 139, 0.25);
    border-radius: 10px;
    padding: 0.65rem 0.85rem;
    margin-bottom: 0.5rem;
    background: rgba(248, 250, 252, 0.04);
    font-size: 0.85rem;
  }
  .ib-meta {
    font-size: 0.76rem;
    opacity: 0.78;
    margin-top: 0.3rem;
  }
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)


@st.cache_resource(show_spinner=False)
def init_engine() -> tuple[object, VectorStore, RAGPipeline, dict[str, str]]:
    settings = get_settings()
    embedder = EmbeddingEngine(settings)
    store = VectorStore(settings, embedder)
    pipeline = RAGPipeline(settings, store)
    providers = {
        "llm": detect_active_providers(settings)["llm"],
        "embeddings": embedder.provider,
        "vector_store": store.backend,
    }
    return settings, store, pipeline, providers


def index_sample_docs(store: VectorStore, settings) -> tuple[int, list[str]]:
    sample_dir = Path(settings.sample_docs_dir)
    if not sample_dir.exists():
        return 0, ["sample_docs/ directory not found."]
    files = sorted(list(sample_dir.glob("*.pdf")) + list(sample_dir.glob("*.txt")) + list(sample_dir.glob("*.md")))
    total_chunks = 0
    msgs: list[str] = []
    for f in files:
        res = ingest_path(f, chunk_size=settings.chunk_size, chunk_overlap=settings.chunk_overlap)
        if res.error:
            msgs.append(f"Error ({f.name}): {res.error}")
            continue
        added = store.add_chunks(res.chunks)
        total_chunks += added
        msgs.extend(res.warnings)
    return total_chunks, msgs


settings, store, pipeline, providers = init_engine()

# Auto-load the 5 sample company PDFs on first startup if vector store is empty
if "bootstrapped" not in st.session_state:
    st.session_state.bootstrapped = True
    if store.count() == 0:
        index_sample_docs(store, settings)

if "messages" not in st.session_state:
    st.session_state.messages = []

if "memory" not in st.session_state:
    st.session_state.memory = ChatMemoryManager()

if "ingested_log" not in st.session_state:
    st.session_state.ingested_log = []

if "pending_prompt" not in st.session_state:
    st.session_state.pending_prompt = None

# Hero Header
st.markdown(
    """
    <div class="ib-hero">
      <h1>IntelliBot <span class="ib-accent">— Context-Aware RAG Chatbot</span></h1>
      <p>Answers exclusively from your uploaded PDF &amp; TXT knowledge base with cosine similarity retrieval, multi-turn conversation memory, citation grounding, and zero internet knowledge leakage.</p>
    </div>
    """,
    unsafe_allow_html=True,
)

# Sidebar Controls
with st.sidebar:
    st.header("Knowledge Base")
    st.caption(
        f"**Documents:** `{len(store.list_sources())}` · "
        f"**Chunks:** `{store.count()}`"
    )

    uploaded_files = st.file_uploader(
        "Upload PDF / TXT / MD documents",
        type=["pdf", "txt", "md"],
        accept_multiple_files=True,
        help="Parsed safely with PyMuPDF (fitz) and chunked recursively.",
    )

    if uploaded_files and st.button("Ingest Uploaded Files", type="primary", use_container_width=True):
        with st.spinner("Parsing, chunking, and embedding documents…"):
            for uf in uploaded_files:
                res = ingest_bytes(
                    uf.name,
                    uf.getvalue(),
                    chunk_size=settings.chunk_size,
                    chunk_overlap=settings.chunk_overlap,
                )
                if res.error:
                    st.error(res.error)
                    st.session_state.ingested_log.append(f"Failed: {res.error}")
                else:
                    added = store.add_chunks(res.chunks)
                    st.success(f"Indexed **{uf.name}** ({res.pages_parsed} pages, {added} chunks)")
                    st.session_state.ingested_log.append(f"Indexed {uf.name}: {added} chunks")
                    for w in res.warnings:
                        st.warning(w)
        st.rerun()

    col_s1, col_s2 = st.columns(2)
    with col_s1:
        if st.button("Load Samples", use_container_width=True, help="Load the 5 demo company PDFs"):
            with st.spinner("Indexing sample PDFs…"):
                added, errs = index_sample_docs(store, settings)
                st.success(f"Loaded {added} chunks from sample PDFs.")
                for e in errs:
                    st.warning(e)
            st.rerun()
    with col_s2:
        if st.button("Clear Store", use_container_width=True, help="Delete all indexed vectors"):
            store.clear()
            st.session_state.ingested_log.clear()
            st.info("Vector store cleared.")
            st.rerun()

    st.divider()
    st.subheader("Retrieval Tuning")
    top_k = st.slider("Top-K Chunks", min_value=2, max_value=8, value=settings.top_k, step=1)
    threshold = st.slider(
        "Grounding Threshold",
        min_value=0.05,
        max_value=0.55,
        value=float(settings.similarity_threshold),
        step=0.02,
        help="Queries below this cosine/hybrid match score trigger the hallucination guard.",
    )

    st.divider()
    st.subheader("Session Controls")
    if st.button("Clear Chat & Memory", use_container_width=True):
        st.session_state.messages = []
        st.session_state.memory.clear()
        st.session_state.pending_prompt = None
        st.rerun()

    st.divider()
    st.caption("**Active Pipeline Config**")
    st.code(
        f"LLM:    {providers['llm']}\n"
        f"Embed:  {providers['embeddings']}\n"
        f"Store:  {providers['vector_store']}\n"
        f"Memory: {st.session_state.memory.backend_name}\n"
        f"Chunk:  {settings.chunk_size} / {settings.chunk_overlap} overlap",
        language="text",
    )

# Main Tabs
tab_chat, tab_docs, tab_eval = st.tabs(["Chat", "Indexed Documents", "RAGAS Evaluation"])

with tab_chat:
    # Quick Starter Prompts when chat is empty
    if not st.session_state.messages:
        st.markdown("##### Try asking from the sample company PDFs:")
        q_cols = st.columns(2)
        starters = [
            "How many paid annual leave days do full-time employees get?",
            "What test coverage is required for pull requests?",
            "How are customer documents encrypted at rest and in transit?",
            "Who won the 1998 FIFA World Cup final?",
        ]
        for idx, q in enumerate(starters):
            if q_cols[idx % 2].button(q, key=f"starter_{idx}", use_container_width=True):
                st.session_state.pending_prompt = q
                st.rerun()

    # Render history
    for msg in st.session_state.messages:
        with st.chat_message(msg["role"]):
            st.markdown(msg["content"])
            meta = msg.get("meta")
            if meta:
                guard_cls = "ib-badge ib-badge-warn" if meta["abstained"] else "ib-badge"
                mem_badge = '<span class="ib-badge">Context Memory Expanded</span>' if meta["used_memory"] else ""
                st.markdown(
                    f'<span class="{guard_cls}">{meta["hallucination_guard"]}</span>'
                    f'{mem_badge}'
                    f'<span class="ib-badge">Retrieval: {meta["retrieval_ms"]:.1f} ms</span>'
                    f'<span class="ib-badge">Total: {meta["total_ms"]:.1f} ms</span>',
                    unsafe_allow_html=True,
                )
                with st.expander(f"Inspect Trace & Retrieved Sources ({len(meta['sources'])})"):
                    if meta["used_memory"]:
                        st.markdown(f"**Rewritten Query:** `{meta['rewritten_query']}`")
                        st.markdown(f"**Memory Terms Added:** `{', '.join(meta['memory_terms'])}`")
                    st.markdown(f"**Generator:** `{meta['provider_used']}` · **Faithfulness Estimate:** `{meta['faithfulness_estimate']:.2f}`")
                    for idx, src in enumerate(meta["sources"], start=1):
                        st.markdown(
                            f"""
                            <div class="ib-source-box">
                              <strong>[{idx}] {src['source']} — Page {src['page']}</strong>
                              <span style="float:right;font-family:monospace;">score {src['score']:.3f} (cos {src['cosine_score']:.3f})</span>
                              <div class="ib-meta">{src['text']}</div>
                            </div>
                            """,
                            unsafe_allow_html=True,
                        )

    # Chat Input
    user_input = st.chat_input("Ask a question strictly grounded in your uploaded documents…")
    active_prompt = st.session_state.pending_prompt or user_input
    st.session_state.pending_prompt = None

    if active_prompt:
        st.session_state.messages.append({"role": "user", "content": active_prompt})
        with st.chat_message("user"):
            st.markdown(active_prompt)

        with st.chat_message("assistant"):
            with st.spinner("Searching vector store & generating grounded answer…"):
                resp = pipeline.answer(
                    active_prompt,
                    memory=st.session_state.memory,
                    top_k=top_k,
                    threshold=threshold,
                )
            st.markdown(resp.answer)
            for w in resp.warnings:
                st.warning(w)

            guard_cls = "ib-badge ib-badge-warn" if resp.abstained else "ib-badge"
            mem_badge = '<span class="ib-badge">Context Memory Expanded</span>' if resp.used_memory else ""
            st.markdown(
                f'<span class="{guard_cls}">{resp.hallucination_guard}</span>'
                f'{mem_badge}'
                f'<span class="ib-badge">Retrieval: {resp.retrieval_ms:.1f} ms</span>'
                f'<span class="ib-badge">Total: {resp.total_ms:.1f} ms</span>',
                unsafe_allow_html=True,
            )
            sources_serialized = [
                {
                    "source": s.source,
                    "page": s.page,
                    "score": s.score,
                    "cosine_score": s.cosine_score,
                    "text": s.text,
                }
                for s in resp.sources
            ]
            with st.expander(f"Inspect Trace & Retrieved Sources ({len(sources_serialized)})"):
                if resp.used_memory:
                    st.markdown(f"**Rewritten Query:** `{resp.rewritten_query}`")
                    st.markdown(f"**Memory Terms Added:** `{', '.join(resp.memory_terms)}`")
                st.markdown(f"**Generator:** `{resp.provider_used}` · **Faithfulness Estimate:** `{resp.faithfulness_estimate:.2f}`")
                for idx, src in enumerate(sources_serialized, start=1):
                    st.markdown(
                        f"""
                        <div class="ib-source-box">
                          <strong>[{idx}] {src['source']} — Page {src['page']}</strong>
                          <span style="float:right;font-family:monospace;">score {src['score']:.3f} (cos {src['cosine_score']:.3f})</span>
                          <div class="ib-meta">{src['text']}</div>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )

        st.session_state.messages.append(
            {
                "role": "assistant",
                "content": resp.answer,
                "meta": {
                    "abstained": resp.abstained,
                    "used_memory": resp.used_memory,
                    "memory_terms": resp.memory_terms,
                    "rewritten_query": resp.rewritten_query,
                    "retrieval_ms": resp.retrieval_ms,
                    "total_ms": resp.total_ms,
                    "provider_used": resp.provider_used,
                    "faithfulness_estimate": resp.faithfulness_estimate,
                    "hallucination_guard": resp.hallucination_guard,
                    "sources": sources_serialized,
                },
            }
        )

    # Active Memory Inspector at bottom
    history_lines = st.session_state.memory.get_formatted_history()
    if history_lines:
        with st.expander("Conversation Buffer Memory (Active Session)"):
            st.code(history_lines, language="text")

with tab_docs:
    st.subheader("Indexed Knowledge Base Sources")
    sources = store.list_sources()
    if not sources:
        st.info("No documents indexed yet. Upload PDF/TXT files or click **Load Samples** in the sidebar.")
    else:
        st.dataframe(sources, use_container_width=True, hide_index=True)

    st.subheader("Quick Vector Search Test")
    probe_q = st.text_input("Test similarity search directly (bypassing LLM):")
    if probe_q:
        hits = store.similarity_search(probe_q, top_k=top_k)
        if not hits:
            st.warning("No matching chunks found.")
        for idx, h in enumerate(hits, start=1):
            st.markdown(
                f"""
                <div class="ib-source-box">
                  <strong>[{idx}] {h.source} — Page {h.page}</strong>
                  <span style="float:right;font-family:monospace;">combined {h.score:.3f} | cosine {h.cosine_score:.3f} | lex {h.lexical_score:.3f}</span>
                  <div class="ib-meta">{h.text}</div>
                </div>
                """,
                unsafe_allow_html=True,
            )

with tab_eval:
    st.subheader("RAGAS Evaluation Report")
    st.caption(
        "Evaluates **faithfulness**, **answer relevancy**, **context precision**, retrieval latency (< 2s constraint), "
        "and out-of-domain **hallucination abstention** on the sample company PDFs."
    )

    report_path = Path(settings.reports_dir) / "ragas_report.json"
    if st.button("Run Live RAGAS Evaluation", type="primary"):
        with st.spinner("Running 10-case RAGAS evaluation suite…"):
            live_report = run_evaluation(pipeline)
            report_path.parent.mkdir(parents=True, exist_ok=True)
            report_path.write_text(json.dumps(live_report, indent=2), encoding="utf-8")
            st.session_state["latest_eval"] = live_report

    report_data = st.session_state.get("latest_eval")
    if report_data is None and report_path.exists():
        try:
            report_data = json.loads(report_path.read_text(encoding="utf-8"))
        except Exception:
            report_data = None

    if report_data:
        summary = report_data["summary"]
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Faithfulness", f"{summary['faithfulness']:.2f}")
        c2.metric("Answer Relevancy", f"{summary['answer_relevancy']:.2f}")
        c3.metric("Context Precision", f"{summary['context_precision']:.2f}")
        c4.metric("Avg Retrieval", f"{summary['avg_retrieval_ms']:.1f} ms")
        st.info(
            f"**Hallucination Guard Pass Rate:** `{summary['hallucination_abstention_rate']}` · "
            f"**< 2s Retrieval Constraint:** `{'PASS' if summary['under_2s_constraint_passed'] else 'FAIL'}`"
        )
        rows = [
            {
                "Question": c["question"],
                "Expected": c["expected_source"] or "ABSTAIN",
                "Abstained": c["abstained"],
                "Faithfulness": c["faithfulness"],
                "Relevancy": c["answer_relevancy"],
                "Precision": c["context_precision"],
                "ms": c["retrieval_ms"],
            }
            for c in report_data["cases"]
        ]
        st.dataframe(rows, use_container_width=True, hide_index=True)
    else:
        st.info("Click **Run Live RAGAS Evaluation** above to generate metrics.")
