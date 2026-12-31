# IntelliBot — Context-Aware RAG Chatbot

**Month 1 Internship Project (Artificial Intelligence Track)** · Built to match the HR-approved **IntelliBot — Context-Aware RAG Chatbot** specification.

> Answers domain-specific questions **exclusively** from uploaded PDF/TXT company documents using Retrieval-Augmented Generation (RAG), persistent cosine-similarity vector search, multi-turn `ConversationBufferMemory`, inline source citations, strict hallucination guards, and RAGAS evaluation metrics.

---

## Live Links

- **Hosted App:** [https://code-a-nova-intellebot-794417790257.asia-southeast1.run.app](https://code-a-nova-intellebot-794417790257.asia-southeast1.run.app)
- **GitHub Repository:** [DURGAPRASADPASULA/code-a-nova-intellebot](https://github.com/DURGAPRASADPASULA/code-a-nova-intellebot)
- **RAGAS Evaluation Report:** [reports/ragas_report.md](reports/ragas_report.md)

---

## Architecture & Data Flow

```mermaid
flowchart LR
    A["PDF / TXT / MD Uploads"] --> B["PyMuPDF (fitz) & TXT Loader"]
    B --> C["RecursiveCharacterTextSplitter (600 / 100)"]
    C --> D["Embeddings (OpenAI / SentenceTransformers / Local Dense)"]
    D --> E[("Vector Store (ChromaDB Persistent / Cosine)")]
    Q["User Query"] --> M["ConversationBufferMemory Reformulation"]
    M --> E
    E --> R["Top-K Cosine Similarity Retrieval"]
    R --> G{"Score >= Threshold?"}
    G -- "No" --> H["Hallucination Guard (Honest Abstention)"]
    G -- "Yes" --> P["Strict Grounded Prompt + Context + History"]
    P --> L["LLM (OpenAI / HuggingFace / Local Grounded)"]
    L --> U["Streamlit UI + Inline Citations + RAG Trace"]
    R --> EV["RAGAS Evaluation (Faithfulness / Relevancy / Precision)"]
```

---

## Tech Stack (Per Project Brief)

| Category | Technology |
| :--- | :--- |
| **Language** | Python 3.11+ |
| **LLM Framework** | LangChain (`langchain-text-splitters`, `langchain-core`, `ConversationBufferMemory`) |
| **LLM Provider** | OpenAI API / HuggingFace Inference (plus zero-key local grounded fallback) |
| **Embeddings** | OpenAI `text-embedding-3-small` / SentenceTransformers `all-MiniLM-L6-v2` (plus fast local dense cosine fallback) |
| **Vector Database** | ChromaDB persistent store with cosine similarity (plus persistent JSON/NumPy cosine fallback in lightweight cloud mode) |
| **UI Framework** | Streamlit (`app.py`) |
| **Document Parsing** | PyMuPDF (`fitz`) for PDFs with graceful error handling + UTF-8 TXT/MD loader |
| **Chat Memory** | LangChain `ConversationBufferMemory` with contextual query reformulation |
| **Env Config** | `python-dotenv` (`.env` / `.env.example` — zero hardcoded API keys) |
| **Evaluation** | RAGAS framework (`scripts/evaluate_ragas.py` + `reports/ragas_report.md`) |

---

## Project Structure

```text
code-a-nova-intellebot/
├── app.py                        # Streamlit conversational UI (Chat, Docs, RAGAS Evaluation)
├── requirements.txt              # Full stack dependencies (LangChain, ChromaDB, SentenceTransformers, RAGAS)
├── requirements-cloud.txt        # Lightweight runtime dependencies for fast cloud hosting (<250 MiB)
├── Procfile                      # Process command for Cloud Run Streamlit deployment
├── .env.example                  # API keys & RAG parameter template (no secrets committed)
├── src/
│   ├── config.py                 # python-dotenv settings & provider auto-detection
│   ├── ingestion.py              # PyMuPDF (fitz) PDF/TXT loader & RecursiveCharacterTextSplitter
│   ├── embeddings.py             # OpenAI / SentenceTransformers / local hashed dense embeddings
│   ├── vector_store.py           # Persistent ChromaDB cosine search (+ NumPy JSON fallback)
│   ├── memory.py                 # LangChain ConversationBufferMemory & follow-up rewriting
│   ├── rag_pipeline.py           # Strict anti-hallucination RAG pipeline & citation grounding
│   └── evaluation.py             # RAGAS metrics (faithfulness, relevancy, context precision)
├── sample_docs/                  # 5 generated sample company PDFs for instant demo
│   ├── 01_company_handbook_hr.pdf
│   ├── 02_engineering_standards.pdf
│   ├── 03_product_faq_guide.pdf
│   ├── 04_security_nda_policy.pdf
│   └── 05_onboarding_roadmap.pdf
├── scripts/
│   ├── generate_sample_pdfs.py   # Rebuilds the 5 demo PDFs with PyMuPDF
│   └── evaluate_ragas.py         # Runs RAGAS evaluation & writes reports/
├── reports/
│   ├── ragas_report.json         # Machine-readable RAGAS scores
│   └── ragas_report.md           # Formatted evaluation report
└── tests/
    └── test_rag_pipeline.py      # Unit tests (corrupt PDFs, memory, abstention, <2s latency)
```

---

## Constraints Compliance

- **No Internet Knowledge Leakage:** System prompt restricts generation exclusively to retrieved context chunks; low-similarity queries trigger the hallucination guard and abstain cleanly.
- **Under 2 Seconds Per Query:** Vector embedding and cosine search execute in milliseconds per query (see [reports/ragas_report.md](reports/ragas_report.md)).
- **Graceful PDF Error Handling:** Empty, corrupted, password-protected, or non-text/scanned PDFs return descriptive warnings/errors without crashing the Streamlit app.
- **Environment Security:** All API keys load via `python-dotenv` from `.env` (gitignored); never hardcoded in source code.

---

## Quick Start (Local)

```bash
git clone https://github.com/DURGAPRASADPASULA/code-a-nova-intellebot.git
cd code-a-nova-intellebot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Optionally add OPENAI_API_KEY or HF_API_TOKEN

# Run automated tests & RAGAS evaluation
python3 -m unittest discover -s tests -v
python3 scripts/evaluate_ragas.py

# Launch Streamlit UI
streamlit run app.py
```

---

## 7-Day Milestone Checklist

- **Day 1:** Environment setup, `.env` config (`python-dotenv`), PyMuPDF (`fitz`) PDF & TXT loader with error handling
- **Day 2:** `RecursiveCharacterTextSplitter` chunking (`600` chars / `100` overlap) & embedding pipeline
- **Day 3:** Persistent ChromaDB vector store with cosine similarity scoring
- **Day 4:** Grounded RAG pipeline connecting top-K chunks to strict anti-hallucination prompt
- **Day 5:** Multi-turn `ConversationBufferMemory` with contextual follow-up rewriting
- **Day 6:** Streamlit UI with multi-file uploader, chat history, source trace inspector & Clear Memory button
- **Day 7:** RAGAS evaluation report (`reports/ragas_report.md`), hallucination testing, unit tests & live deployment

---

## License

MIT License.
