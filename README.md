# IntelleBot — Context-Aware RAG Chatbot for Code-A-Nova

**Month 1 Internship Project** · A transparent, zero-dependency **Context-Aware Hybrid RAG (Retrieval-Augmented Generation) Chatbot** crafted for [Code-A-Nova](https://code-a-nova.in/).

> Unlike basic FAQ bots, **IntelleBot** runs a real, inspectable **7-stage RAG pipeline** with overlapping heading-aware chunking, dual **BM25 + n-gram Vector Cosine** indexing, **Reciprocal Rank Fusion (RRF)**, **multi-turn query reformulation**, **clickable inline citations**, **honest abstention guards**, and **live document ingestion** right inside the browser.

---

## Live Links

- **GitHub Repository:** [DURGAPRASADPASULA/code-a-nova-intellebot](https://github.com/DURGAPRASADPASULA/code-a-nova-intellebot)
- **Hosted App:** [https://code-a-nova-intellebot-794417790257.asia-southeast1.run.app](https://code-a-nova-intellebot-794417790257.asia-southeast1.run.app)

---

## Key Features

### 1. Context-Aware Hybrid RAG Pipeline (`lib/rag.js`)
- **Heading-Aware Overlapping Chunking:** Splits Markdown documents into ~520-char chunks with ~90-char overlap while preserving document titles, section headings, and character offsets.
- **Dual Indexing:** Simultaneously builds a **BM25 lexical inverted index** (`k1=1.5`, `b=0.75`) and an **L2-normalized TF-IDF + character-trigram vector index** for strong typo resilience (`"iternship"`, `"stipned"`, `"hacakthon"`).
- **Multi-Turn Context Reformulation:** Tracks active topic, document, and entities across conversation turns so follow-ups like *"Is it paid?"* or *"How long does it last?"* are automatically rewritten with prior context before retrieval.
- **Reciprocal Rank Fusion (RRF):** Combines BM25 and Vector rankings (`Σ 1/(60 + rank)`) with exact-phrase, heading, and audience-role boosts.
- **Honest Abstention Guard:** Refuses to hallucinate when no chunks clear the user's minimum relevance threshold.
- **Optional Gemini API Upgrade:** Set `GEMINI_API_KEY` to augment local retrieval/synthesis with live Gemini embeddings and grounded generation strictly constrained to retrieved chunks.

### 2. Interactive RAG Trace Inspector & Tuning
- **Trace Tab:** View original vs. rewritten query, resolved context tokens, typo corrections, per-stage latency (`Rewrite / Retrieve / Synth / Total`), and chunk-level BM25 vs. Vector score bars.
- **Clickable Inline Citations:** Click `[1]`, `[2]`, `[3]` in any reply to jump straight to and highlight the exact source chunk.
- **Tuning Tab:** Switch retrieval mode (`Hybrid RRF` / `BM25 Lexical` / `Vector Cosine`), response persona (`Mentor` / `Concise` / `Technical`), `Top-K` (`2–6`), and `Min Relevance Threshold`.

### 3. Live Knowledge Studio & Retrieval Lab
- Upload or drag-and-drop `.md`, `.txt`, `.json`, or `.csv` files directly into the active RAG index — chunked and searchable immediately!
- **Side-by-Side Comparison Sandbox:** Run any query across `BM25`, `Vector Cosine`, and `Hybrid RRF` simultaneously.
- **Chunk Inspector Modal:** Inspect every chunk split and character range inside any document.

### 4. Code-A-Nova Interactive Support Cards & Analytics
- Inline **Internship Tracks Comparison**, **Certificate ID Format Checker**, **Client Project Scope & Budget Estimator**, **Support Ticket Draft Generator**, and **7-Stage RAG Flow** card.
- **Session RAG Analytics:** Live grounding rate, abstention count, context-expanded queries, average latency, retrieval modes, and domain breakdown.
- **Productivity UX:** Dual Light/Dark editorial theme, slash commands (`/intern`, `/apply`, `/month1`, `/cert`, `/hack`, `/resume`, `/mentor`, `/project`, `/rag`, `/contact`), Web Speech voice input, `⌘K` new chat shortcut, persistent browser thread history, and `.md` transcript export.

---

## Project Structure

```text
code-a-nova-intellebot/
├── server.js               # Zero-dependency Node.js server (static UI + RAG REST APIs)
├── package.json            # Start, syntax check, and automated RAG smoke tests
├── .env.example            # Optional PORT / GEMINI_API_KEY configuration
├── data/
│   └── corpus.js           # 10 structured Code-A-Nova knowledge docs & catalogs
├── lib/
│   ├── rag.js              # Chunking, BM25, vector cosine, RRF, context memory & synthesis
│   └── validators.js       # Certificate ID format validation & URL sanitizer
├── scripts/
│   └── smoke-test.js       # Automated unit/integration tests for the RAG pipeline
└── public/
    ├── index.html          # Semantic split-pane AI studio layout
    ├── favicon.svg         # Custom geometric IntelleBot SVG mark
    ├── css/
    │   └── styles.css      # Responsive dual-theme CSS design system
    └── js/
        ├── markdown.js     # Safe Markdown renderer with inline citation pills
        ├── cards.js        # Interactive inline Code-A-Nova domain widgets
        └── app.js          # Frontend controller, Knowledge Studio & Trace Inspector
```

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Runtime health check, active engine mode, doc/chunk counts |
| `GET` | `/api/bootstrap` | Initial brand metadata, starters, slash commands & corpus overview |
| `GET` | `/api/documents` | List all indexed documents with chunk counts & tags |
| `GET` | `/api/documents/:id` | Full document metadata and individual chunk splits |
| `POST` | `/api/documents` | Ingest a new custom document and rebuild BM25 + vector indices live |
| `DELETE` | `/api/documents/:id` | Remove a custom document and rebuild indices |
| `POST` | `/api/retrieve` | Test retrieval (`compare: true` returns BM25, Vector & Hybrid RRF side-by-side) |
| `POST` | `/api/chat` | Run full context-aware RAG pipeline and return grounded reply + trace |
| `GET` | `/api/validate-cert?id=...` | Validate certificate reference ID format |
| `POST` | `/api/feedback` | Record session helpfulness rating (`up` / `down`) |
| `GET` | `/api/metrics` | Session RAG analytics (grounding rate, latency, mode/category counts) |

---

## Quick Start (Local)

Requires **Node.js 20+** (zero npm packages required).

```bash
git clone https://github.com/DURGAPRASADPASULA/code-a-nova-intellebot.git
cd code-a-nova-intellebot
npm run check
npm test
npm start
```

Open `http://localhost:8080` in your browser.

### Optional: Enable Live Gemini Mode

Copy `.env.example` to `.env` (or pass environment variables when hosting):

```bash
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBED_MODEL=gemini-embedding-001
```

---

## License

MIT License — built as a Month 1 internship showcase project for **Code-A-Nova**.
