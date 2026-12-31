'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const Corpus = require('./data/corpus.js');
const { RagEngine } = require('./lib/rag.js');
const { validateCertificateId } = require('./lib/validators.js');

const PORT = Number.parseInt(process.env.PORT || '8080', 10) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const GEMINI_EMBED_MODEL = (process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001').trim();
const MAX_BODY_BYTES = 256 * 1024;

const rag = new RagEngine(Corpus.DOCUMENTS, {
  chunkSize: 520,
  chunkOverlap: 90,
  maxCustomDocs: 25
});

// Ephemeral in-memory session telemetry (zero PII persisted)
const metrics = {
  startedAt: new Date().toISOString(),
  totalQueries: 0,
  groundedReplies: 0,
  abstainedReplies: 0,
  contextExpandedQueries: 0,
  geminiEnhancedReplies: 0,
  totalLatencyMs: 0,
  modeCounts: { hybrid: 0, bm25: 0, vector: 0 },
  categoryCounts: {},
  feedback: { up: 0, down: 0 }
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self), geolocation=(), camera=()');
}

function sendJson(res, statusCode, payload) {
  setSecurityHeaders(res);
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request payload exceeds 256 KB limit.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

async function fetchGeminiEmbedding(text) {
  if (!GEMINI_API_KEY) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_EMBED_MODEL)}:embedContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: `models/${GEMINI_EMBED_MODEL}`,
        content: { parts: [{ text: String(text || '').slice(0, 4000) }] }
      })
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    const values = data && data.embedding && data.embedding.values;
    return Array.isArray(values) ? values : null;
  } catch {
    return null;
  }
}

async function ensureGeminiCorpusEmbeddings() {
  if (!GEMINI_API_KEY) return false;
  const missing = rag.chunks.filter((c) => !rag.geminiEmbeddings.has(c.chunkId));
  if (missing.length === 0) return true;
  // Embed up to 12 missing chunks opportunistically without slowing down cold responses
  const batch = missing.slice(0, 12);
  await Promise.all(
    batch.map(async (chunk) => {
      const emb = await fetchGeminiEmbedding(`${chunk.docTitle} — ${chunk.sectionHeading}\n${chunk.text}`);
      if (emb) rag.geminiEmbeddings.set(chunk.chunkId, emb);
    })
  );
  return rag.geminiEmbeddings.size === rag.chunks.length;
}

async function callGeminiGrounded(query, retrieval, style, history) {
  if (!GEMINI_API_KEY || !retrieval.hits.length) return null;
  try {
    const styleGuide =
      style === 'concise'
        ? 'Respond concisely in 2–4 crisp bullet points.'
        : style === 'technical'
          ? 'Respond with clear technical structure, short code spans where relevant, and crisp Markdown.'
          : 'Respond in a warm, helpful, clear mentor tone using clean Markdown.';

    const contextBlock = retrieval.hits
      .map((h) => `[${h.rank}] Source: ${h.docTitle} — ${h.sectionHeading} (${h.chunkId})\n${h.text}`)
      .join('\n\n');

    const systemInstruction = [
      'You are IntelleBot, the context-aware RAG chatbot for Code-A-Nova (https://code-a-nova.in/).',
      styleGuide,
      'Strictly answer ONLY from the numbered retrieved context chunks below. Cite facts inline using [1], [2], etc.',
      'Never invent phone numbers, private emails, cohort dates not in context, or live certificate verification results.',
      'If the context does not contain the answer, say so clearly and point the user to https://code-a-nova.in/contact.',
      '--- RETRIEVED CONTEXT ---',
      contextBlock
    ].join('\n\n');

    const contents = (Array.isArray(history) ? history : []).slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '').slice(0, 900) }]
    }));
    contents.push({ role: 'user', parts: [{ text: query.slice(0, 1200) }] });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600
        }
      })
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';
    if (!text) return null;
    return text;
  } catch {
    return null;
  }
}

function serveStatic(req, res, pathname) {
  let reqPath = pathname === '/' ? '/index.html' : pathname;
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  const safePath = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(fallback, (fbErr, data) => {
        if (fbErr) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        setSecurityHeaders(res);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
      });
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    setSecurityHeaders(res);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = reqUrl.pathname;

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      const overview = rag.getCorpusOverview();
      return sendJson(res, 200, {
        status: 'ok',
        name: Corpus.BRAND.botName,
        brand: Corpus.BRAND.name,
        engineMode: GEMINI_API_KEY ? 'hybrid-rag-gemini' : 'hybrid-rag-local',
        geminiConfigured: Boolean(GEMINI_API_KEY),
        documents: overview.totalDocuments,
        chunks: overview.totalChunks,
        uptimeSeconds: Math.round(process.uptime())
      });
    }

    if (req.method === 'GET' && pathname === '/api/bootstrap') {
      return sendJson(res, 200, {
        brand: Corpus.BRAND,
        internshipTracks: Corpus.INTERNSHIP_TRACKS,
        serviceCatalog: Corpus.SERVICE_CATALOG,
        slashCommands: Corpus.SLASH_COMMANDS,
        starters: Corpus.STARTERS,
        corpus: rag.getCorpusOverview(),
        engineMode: GEMINI_API_KEY ? 'hybrid-rag-gemini' : 'hybrid-rag-local'
      });
    }

    if (req.method === 'GET' && pathname === '/api/documents') {
      return sendJson(res, 200, rag.getCorpusOverview());
    }

    if (req.method === 'GET' && pathname.startsWith('/api/documents/')) {
      const docId = decodeURIComponent(pathname.slice('/api/documents/'.length));
      const detail = rag.getDocumentDetail(docId);
      if (!detail) return sendJson(res, 404, { error: 'Document not found.' });
      return sendJson(res, 200, detail);
    }

    if (req.method === 'POST' && pathname === '/api/documents') {
      const body = await readJsonBody(req);
      const result = rag.addDocument(body);
      return sendJson(res, 201, {
        ...result,
        corpus: rag.getCorpusOverview()
      });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/documents/')) {
      const docId = decodeURIComponent(pathname.slice('/api/documents/'.length));
      const result = rag.deleteDocument(docId);
      if (!result.found) return sendJson(res, 404, { error: 'Document not found.' });
      return sendJson(res, 200, {
        deleted: docId,
        corpus: rag.getCorpusOverview()
      });
    }

    if (req.method === 'POST' && pathname === '/api/retrieve') {
      const body = await readJsonBody(req);
      const query = String(body.query || '').trim();
      if (!query) return sendJson(res, 400, { error: 'Query is required.' });
      const topK = Number(body.topK) || 4;
      const minScore = Number(body.minScore) || 0.08;
      const role = String(body.role || 'auto');

      // Run all 3 modes in parallel for side-by-side comparison inside Knowledge Studio
      const compare = Boolean(body.compare);
      if (compare) {
        const hybrid = rag.retrieve(query, { mode: 'hybrid', topK, minScore, role });
        const bm25 = rag.retrieve(query, { mode: 'bm25', topK, minScore, role });
        const vector = rag.retrieve(query, { mode: 'vector', topK, minScore, role });
        return sendJson(res, 200, { query, hybrid, bm25, vector });
      }
      const mode = ['hybrid', 'bm25', 'vector'].includes(body.mode) ? body.mode : 'hybrid';
      const result = rag.retrieve(query, { mode, topK, minScore, role });
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && pathname === '/api/chat') {
      const tStart = performance.now();
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      if (!message) return sendJson(res, 400, { error: 'Message cannot be empty.' });
      if (message.length > 2000) return sendJson(res, 400, { error: 'Message exceeds 2,000 characters.' });

      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const memory = body.memory && typeof body.memory === 'object' ? body.memory : {};
      const style = ['mentor', 'concise', 'technical'].includes(body.style) ? body.style : 'mentor';
      const mode = ['hybrid', 'bm25', 'vector'].includes(body.mode) ? body.mode : 'hybrid';
      const role = ['auto', 'student', 'intern', 'hackathon', 'client'].includes(body.role) ? body.role : 'auto';
      const topK = Math.max(2, Math.min(6, Number(body.topK) || 4));
      const minScore = Math.max(0.02, Math.min(0.8, Number(body.minScore) || 0.08));

      let queryEmbedding = null;
      if (GEMINI_API_KEY && mode !== 'bm25') {
        const ready = await ensureGeminiCorpusEmbeddings();
        if (ready) queryEmbedding = await fetchGeminiEmbedding(message);
      }

      const retrieval = rag.retrieve(message, {
        history,
        memory,
        mode,
        topK,
        minScore,
        role,
        queryEmbedding
      });

      const sentiment = rag.detectSentiment(message);
      const localSynth = rag.synthesizeLocalAnswer(message, retrieval, style, sentiment);

      let finalAnswer = localSynth.answer;
      let generator = 'local-grounded-synthesizer';

      if (GEMINI_API_KEY && !localSynth.abstained && retrieval.hits.length > 0) {
        const tGem = performance.now();
        const gemText = await callGeminiGrounded(
          retrieval.reformulation.rewrittenQuery,
          retrieval,
          style,
          history
        );
        if (gemText) {
          finalAnswer = gemText;
          generator = `gemini:${GEMINI_MODEL}`;
          localSynth.synthMs = Math.round((performance.now() - tGem) * 100) / 100;
          metrics.geminiEnhancedReplies += 1;
        }
      }

      const updatedMemory = rag.updateMemory(memory, message, retrieval);
      const totalMs = Math.round((performance.now() - tStart) * 100) / 100;

      // Update session metrics
      metrics.totalQueries += 1;
      metrics.modeCounts[mode] = (metrics.modeCounts[mode] || 0) + 1;
      metrics.totalLatencyMs += totalMs;
      if (localSynth.grounded) metrics.groundedReplies += 1;
      if (localSynth.abstained) metrics.abstainedReplies += 1;
      if (retrieval.reformulation.usedContext) metrics.contextExpandedQueries += 1;
      if (retrieval.hits[0]) {
        const cat = retrieval.hits[0].category || 'general';
        metrics.categoryCounts[cat] = (metrics.categoryCounts[cat] || 0) + 1;
      }

      return sendJson(res, 200, {
        answer: finalAnswer,
        generator,
        sentiment,
        confidence: localSynth.confidence,
        grounded: localSynth.grounded,
        abstained: localSynth.abstained,
        citationsUsed: localSynth.citationsUsed,
        card: localSynth.card,
        followUps: localSynth.followUps,
        memory: updatedMemory,
        trace: {
          mode: retrieval.mode,
          topK: retrieval.topK,
          minScore: retrieval.minScore,
          embeddingSource: retrieval.embeddingSource,
          candidateCount: retrieval.candidateCount,
          reformulation: retrieval.reformulation,
          timings: {
            rewriteMs: retrieval.timings.rewriteMs,
            retrieveMs: retrieval.timings.retrieveMs,
            synthesizeMs: localSynth.synthMs,
            totalMs
          },
          sources: retrieval.hits
        }
      });
    }

    if (req.method === 'GET' && pathname === '/api/validate-cert') {
      const id = reqUrl.searchParams.get('id') || '';
      return sendJson(res, 200, validateCertificateId(id));
    }

    if (req.method === 'POST' && pathname === '/api/feedback') {
      const body = await readJsonBody(req);
      if (body.rating === 'up') metrics.feedback.up += 1;
      else if (body.rating === 'down') metrics.feedback.down += 1;
      else return sendJson(res, 400, { error: 'rating must be "up" or "down".' });
      return sendJson(res, 200, { ok: true, feedback: metrics.feedback });
    }

    if (req.method === 'GET' && pathname === '/api/metrics') {
      const avgLatencyMs = metrics.totalQueries > 0
        ? Math.round((metrics.totalLatencyMs / metrics.totalQueries) * 100) / 100
        : 0;
      const groundingRate = metrics.totalQueries > 0
        ? Math.round((metrics.groundedReplies / metrics.totalQueries) * 100)
        : 100;
      return sendJson(res, 200, {
        ...metrics,
        avgLatencyMs,
        groundingRate,
        corpus: rag.getCorpusOverview()
      });
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API endpoint not found.' });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    const code = Number(err && err.statusCode) || 500;
    return sendJson(res, code, {
      error: code < 500 ? err.message : 'Internal server error.'
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`IntelleBot listening at http://localhost:${PORT}`);
});
