'use strict';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for',
  'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after',
  'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under',
  'again', 'further', 'once', 'here', 'there', 'where', 'why', 'how', 'all', 'any', 'both',
  'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
  'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'don', 'should',
  'now', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'of', 'this', 'that', 'these', 'those', 'i', 'me', 'my', 'myself',
  'we', 'our', 'you', 'your', 'he', 'him', 'his', 'she', 'her', 'it', 'its', 'they', 'them',
  'their', 'what', 'which', 'who', 'whom', 'would', 'could', 'please', 'tell', 'know',
  'give', 'want', 'need', 'get', 'also', 'well', 'much', 'many', 'like', 'one', 'two'
]);

const SYNONYMS = {
  cost: ['price', 'pricing', 'fee', 'budget', 'paid', 'stipend'],
  salary: ['stipend', 'paid', 'pay', 'compensation'],
  stipend: ['paid', 'salary', 'pay', 'compensation', 'inr'],
  paid: ['stipend', 'salary', 'compensation', 'unpaid'],
  unpaid: ['stipend', 'paid'],
  job: ['internship', 'intern', 'role', 'career', 'opening'],
  join: ['apply', 'register', 'enroll', 'onboarding'],
  apply: ['application', 'register', 'deadline', 'enroll'],
  cert: ['certificate', 'verification', 'verify', 'credential'],
  certificate: ['verify', 'verification', 'offer', 'lor'],
  verify: ['verification', 'authentic', 'valid', 'registry', 'certificate'],
  fake: ['verify', 'valid', 'authentic', 'certificate'],
  event: ['hackathon', 'curex', 'buildx', 'competition'],
  hackathon: ['curex', 'buildx', 'team', 'round', 'prize'],
  curex: ['hackathon', 'healthcare', 'march', 'team', '149'],
  cv: ['resume', 'ats', 'builder'],
  resume: ['ats', 'builder', 'cv', 'fresher'],
  coach: ['mentor', 'mentorship', 'guidance'],
  mentor: ['mentorship', 'review', 'guidance'],
  capstone: ['final', 'cse', 'project', 'hub'],
  repo: ['github', 'repository', 'submission', 'readme'],
  deploy: ['hosted', 'live', 'url', 'submission'],
  wfh: ['remote', 'work', 'home'],
  remote: ['wfh', 'home', 'flexible'],
  human: ['contact', 'support', 'escalate', 'ticket'],
  agent: ['ai', 'llm', 'rag', 'support', 'bot'],
  website: ['web', 'app', 'landing', 'service'],
  app: ['mobile', 'react', 'native', 'web'],
  rag: ['retrieval', 'bm25', 'vector', 'cosine', 'rrf', 'chunking', 'grounding', 'citation'],
  hybrid: ['bm25', 'vector', 'rrf', 'rag'],
  memory: ['context', 'reformulation', 'multi-turn', 'follow-up'],
  mistake: ['typo', 'correction', 'wrong'],
  delay: ['missing', 'pending', 'spam', 'certificate']
};

const SENTIMENT_FRUSTRATED = [
  'angry', 'frustrated', 'upset', 'disappointed', 'unacceptable', 'scam', 'fake', 'terrible',
  'worst', 'useless', 'broken', 'stuck', 'ignored', 'urgent', 'complaint', 'escalate', 'asap',
  'not received', 'still waiting', 'no response', 'locked out', 'help urgently'
];

const GREETING_PATTERNS = /^(hi|hii+|hello|hey|namaste|good\s+(morning|afternoon|evening)|yo|greetings|start)\b[!.,\s]*$/i;
const THANKS_PATTERNS = /^(thanks?|thank\s+you|thx|ty|awesome|great|perfect|nice|cool|bye|goodbye|see\s+ya|done|all\s+good)\b[!.,\s]*$/i;
const FOLLOW_UP_SIGNALS = /\b(it|its|this|that|they|them|their|those|there|more|else|also|and\s+what|what\s+about|how\s+long|how\s+much|is\s+it|are\s+they|does\s+it|when\s+is\s+it|where\s+to|explain\s+more|details?)\b/i;

function stemLite(token) {
  let t = token;
  if (t.length <= 3) return t;
  if (t.endsWith('ies') && t.length > 4) return t.slice(0, -3) + 'y';
  if (t.endsWith('ing') && t.length > 5) return t.slice(0, -3);
  if (t.endsWith('ation') && t.length > 7) return t.slice(0, -5);
  if (t.endsWith('ment') && t.length > 6) return t.slice(0, -4);
  if (t.endsWith('ness') && t.length > 6) return t.slice(0, -4);
  if (t.endsWith('ed') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('es') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('s') && !t.endsWith('ss') && t.length > 3) return t.slice(0, -1);
  return t;
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, ' ')
    .replace(/[^a-z0-9₹$+./:\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text, options = {}) {
  const { keepStopwords = false, stem = true } = options;
  const cleaned = normalizeText(text).replace(/[./:]+/g, ' ');
  const raw = cleaned.split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of raw) {
    const cleanW = w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    if (!cleanW || cleanW.length < 2) {
      if (cleanW === '1' || cleanW === '2' || cleanW === '3' || cleanW === '4') {
        out.push(cleanW);
      }
      continue;
    }
    if (!keepStopwords && STOPWORDS.has(cleanW)) continue;
    out.push(stem ? stemLite(cleanW) : cleanW);
  }
  return out;
}

function charTrigrams(tokens) {
  const grams = [];
  for (const t of tokens) {
    if (t.length < 3) {
      grams.push(`#${t}`);
      continue;
    }
    const padded = `^${t}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      grams.push(`~${padded.slice(i, i + 3)}`);
    }
  }
  return grams;
}

function expandTokensWithSynonyms(tokens) {
  const weighted = new Map();
  for (const t of tokens) {
    weighted.set(t, Math.max(weighted.get(t) || 0, 1.0));
    const syns = SYNONYMS[t];
    if (syns) {
      for (const s of syns) {
        const st = stemLite(s);
        if (!weighted.has(st)) {
          weighted.set(st, 0.52);
        }
      }
    }
  }
  return weighted;
}

function levenshteinBounded(a, b, maxDist = 2) {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const m = a.length;
  const n = b.length;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function chunkDocument(doc, chunkSize = 520, overlap = 90) {
  const text = String(doc.content || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  const sections = [];
  const lines = text.split('\n');
  let currentHeading = doc.title;
  let buffer = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      if (buffer.join('\n').trim()) {
        sections.push({ heading: currentHeading, body: buffer.join('\n').trim() });
        buffer = [];
      }
      currentHeading = headingMatch[1].trim();
    } else {
      buffer.push(line);
    }
  }
  if (buffer.join('\n').trim()) {
    sections.push({ heading: currentHeading, body: buffer.join('\n').trim() });
  }

  const chunks = [];
  let charCursor = 0;

  for (const sec of sections) {
    const body = sec.body;
    if (body.length <= chunkSize) {
      chunks.push({
        chunkId: `${doc.id}#c${chunks.length + 1}`,
        docId: doc.id,
        docTitle: doc.title,
        filename: doc.filename || `${doc.id}.md`,
        category: doc.category || 'custom',
        sectionHeading: sec.heading,
        chunkIndex: chunks.length + 1,
        text: body,
        charStart: charCursor,
        charEnd: charCursor + body.length,
        sourceUrl: doc.sourceUrl || null,
        roleTags: Array.isArray(doc.roleTags) ? doc.roleTags : ['auto'],
        docTags: Array.isArray(doc.tags) ? doc.tags : [],
        cardHint: doc.cardHint || null,
        isCustom: Boolean(doc.isCustom)
      });
      charCursor += body.length + 2;
      continue;
    }

    const paragraphs = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    let current = '';

    const pushChunk = (sliceText) => {
      const trimmed = sliceText.trim();
      if (!trimmed) return;
      chunks.push({
        chunkId: `${doc.id}#c${chunks.length + 1}`,
        docId: doc.id,
        docTitle: doc.title,
        filename: doc.filename || `${doc.id}.md`,
        category: doc.category || 'custom',
        sectionHeading: sec.heading,
        chunkIndex: chunks.length + 1,
        text: trimmed,
        charStart: charCursor,
        charEnd: charCursor + trimmed.length,
        sourceUrl: doc.sourceUrl || null,
        roleTags: Array.isArray(doc.roleTags) ? doc.roleTags : ['auto'],
        docTags: Array.isArray(doc.tags) ? doc.tags : [],
        cardHint: doc.cardHint || null,
        isCustom: Boolean(doc.isCustom)
      });
      charCursor += Math.max(1, trimmed.length - overlap);
    };

    for (const para of paragraphs) {
      if ((current + '\n\n' + para).trim().length <= chunkSize) {
        current = current ? `${current}\n\n${para}` : para;
      } else if (para.length > chunkSize) {
        if (current) {
          pushChunk(current);
          current = '';
        }
        let start = 0;
        while (start < para.length) {
          let end = Math.min(para.length, start + chunkSize);
          if (end < para.length) {
            const lastPeriod = para.lastIndexOf('. ', end);
            const lastSpace = para.lastIndexOf(' ', end);
            if (lastPeriod > start + chunkSize * 0.55) end = lastPeriod + 1;
            else if (lastSpace > start + chunkSize * 0.55) end = lastSpace;
          }
          pushChunk(para.slice(start, end));
          if (end >= para.length) break;
          start = Math.max(start + 1, end - overlap);
        }
      } else {
        pushChunk(current);
        const tail = overlap > 0 && current.length > overlap ? current.slice(-overlap).trim() : '';
        const boundaryTail = tail ? tail.replace(/^\S*\s*/, '') : '';
        current = boundaryTail ? `${boundaryTail}\n\n${para}` : para;
      }
    }
    if (current.trim()) pushChunk(current);
  }

  return chunks;
}

class RagEngine {
  constructor(initialDocs = [], options = {}) {
    this.chunkSize = options.chunkSize || 520;
    this.chunkOverlap = options.chunkOverlap || 90;
    this.maxCustomDocs = options.maxCustomDocs || 25;
    this.documents = [];
    this.chunks = [];
    this.idf = new Map();
    this.avgDocLen = 0;
    this.vocabulary = new Set();
    this.vocabList = [];
    this.docStats = [];
    this.geminiEmbeddings = new Map();

    for (const doc of initialDocs) {
      this.documents.push({ ...doc, isCustom: false });
    }
    this.rebuildIndex();
  }

  rebuildIndex() {
    this.chunks = [];
    for (const doc of this.documents) {
      const docChunks = chunkDocument(doc, this.chunkSize, this.chunkOverlap);
      this.chunks.push(...docChunks);
    }

    const totalChunks = this.chunks.length || 1;
    const df = new Map();
    this.docStats = [];
    this.vocabulary = new Set();
    let totalTokens = 0;

    for (const chunk of this.chunks) {
      const headingTokens = tokenize(chunk.sectionHeading);
      const docTitleTokens = tokenize(chunk.docTitle);
      const tagTokens = tokenize(chunk.docTags.join(' '));
      const bodyTokens = tokenize(chunk.text);

      // Build BM25 term frequencies (boost headings & tags slightly inside index)
      const tf = new Map();
      const addWeighted = (arr, weight) => {
        for (const t of arr) {
          tf.set(t, (tf.get(t) || 0) + weight);
          this.vocabulary.add(t);
        }
      };
      addWeighted(bodyTokens, 1.0);
      addWeighted(headingTokens, 2.0);
      addWeighted(docTitleTokens, 1.4);
      addWeighted(tagTokens, 1.1);

      const bigrams = [];
      const seq = [...headingTokens, ...bodyTokens];
      for (let i = 0; i < seq.length - 1; i++) {
        bigrams.push(`${seq[i]}_${seq[i + 1]}`);
      }
      const uniqueLexical = new Set([...tf.keys()]);

      // Vector features: lexical tokens + bigrams + character trigrams for typo tolerance
      const vecRaw = new Map();
      for (const [k, v] of tf.entries()) {
        vecRaw.set(`w:${k}`, (vecRaw.get(`w:${k}`) || 0) + v);
      }
      for (const bg of bigrams) {
        vecRaw.set(`b:${bg}`, (vecRaw.get(`b:${bg}`) || 0) + 0.65);
      }
      const trigrams = charTrigrams([...headingTokens, ...bodyTokens.slice(0, 120)]);
      for (const tg of trigrams) {
        vecRaw.set(tg, (vecRaw.get(tg) || 0) + 0.35);
      }

      const uniqueVec = new Set(vecRaw.keys());
      for (const key of uniqueVec) {
        df.set(key, (df.get(key) || 0) + 1);
      }
      for (const key of uniqueLexical) {
        df.set(`lex:${key}`, (df.get(`lex:${key}`) || 0) + 1);
      }

      const docLen = bodyTokens.length + headingTokens.length;
      totalTokens += docLen;

      this.docStats.push({
        chunk,
        tf,
        vecRaw,
        docLen,
        headingNorm: normalizeText(chunk.sectionHeading),
        titleNorm: normalizeText(chunk.docTitle),
        textNorm: normalizeText(chunk.text),
        vector: new Map(),
        vecNorm: 1
      });
    }

    this.avgDocLen = totalTokens / totalChunks;
    this.vocabList = Array.from(this.vocabulary);
    this.idf = new Map();
    for (const [key, count] of df.entries()) {
      this.idf.set(key, Math.log(1 + (totalChunks - count + 0.5) / (count + 0.5)));
    }

    // Compute L2-normalized sublinear TF-IDF vectors for cosine similarity
    for (const stat of this.docStats) {
      let sumSq = 0;
      const vec = new Map();
      for (const [key, rawCount] of stat.vecRaw.entries()) {
        const w = (1 + Math.log(rawCount)) * (this.idf.get(key) || 1);
        vec.set(key, w);
        sumSq += w * w;
      }
      stat.vector = vec;
      stat.vecNorm = Math.sqrt(sumSq) || 1;
    }

    // Drop stale cached Gemini embeddings for deleted docs
    const validIds = new Set(this.chunks.map((c) => c.chunkId));
    for (const key of this.geminiEmbeddings.keys()) {
      if (!validIds.has(key)) this.geminiEmbeddings.delete(key);
    }
  }

  addDocument(input) {
    const customCount = this.documents.filter((d) => d.isCustom).length;
    if (customCount >= this.maxCustomDocs) {
      throw Object.assign(new Error(`Custom document limit reached (${this.maxCustomDocs} documents max). Delete a custom doc first.`), { statusCode: 400 });
    }
    const title = String(input.title || '').trim().slice(0, 120);
    const content = String(input.content || '').trim();
    if (!title) {
      throw Object.assign(new Error('Document title is required.'), { statusCode: 400 });
    }
    if (content.length < 20) {
      throw Object.assign(new Error('Document content must be at least 20 characters.'), { statusCode: 400 });
    }
    if (content.length > 120000) {
      throw Object.assign(new Error('Document exceeds maximum size of 120,000 characters.'), { statusCode: 413 });
    }

    const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'custom';
    const docId = `custom-${safeSlug}-${Date.now().toString(36).slice(-4)}`;
    const filename = String(input.filename || `${safeSlug}.md`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
      : tokenize(title + ' ' + content.slice(0, 400)).slice(0, 8);

    const doc = {
      id: docId,
      title,
      filename,
      category: String(input.category || 'custom').trim().slice(0, 32) || 'custom',
      roleTags: ['auto', 'student', 'intern', 'hackathon', 'client'],
      updatedAt: new Date().toISOString().slice(0, 10),
      sourceUrl: input.sourceUrl || null,
      cardHint: null,
      tags,
      content,
      isCustom: true
    };
    this.documents.push(doc);
    this.rebuildIndex();
    const addedChunks = this.chunks.filter((c) => c.docId === docId);
    return {
      document: this.summarizeDocument(doc),
      chunksCreated: addedChunks.length
    };
  }

  deleteDocument(docId) {
    const idx = this.documents.findIndex((d) => d.id === docId);
    if (idx === -1) return { found: false };
    if (!this.documents[idx].isCustom) {
      throw Object.assign(new Error('Built-in Code-A-Nova knowledge documents cannot be deleted.'), { statusCode: 403 });
    }
    this.documents.splice(idx, 1);
    this.rebuildIndex();
    return { found: true };
  }

  summarizeDocument(doc) {
    const docChunks = this.chunks.filter((c) => c.docId === doc.id);
    return {
      id: doc.id,
      title: doc.title,
      filename: doc.filename,
      category: doc.category,
      updatedAt: doc.updatedAt,
      sourceUrl: doc.sourceUrl,
      tags: doc.tags,
      charCount: doc.content.length,
      chunkCount: docChunks.length,
      isCustom: Boolean(doc.isCustom)
    };
  }

  getCorpusOverview() {
    const categoryCounts = {};
    for (const d of this.documents) {
      categoryCounts[d.category] = (categoryCounts[d.category] || 0) + 1;
    }
    return {
      totalDocuments: this.documents.length,
      customDocuments: this.documents.filter((d) => d.isCustom).length,
      totalChunks: this.chunks.length,
      vocabularySize: this.vocabulary.size,
      chunkSize: this.chunkSize,
      chunkOverlap: this.chunkOverlap,
      categoryCounts,
      documents: this.documents.map((d) => this.summarizeDocument(d))
    };
  }

  getDocumentDetail(docId) {
    const doc = this.documents.find((d) => d.id === docId);
    if (!doc) return null;
    const chunks = this.chunks.filter((c) => c.docId === docId);
    return {
      ...this.summarizeDocument(doc),
      content: doc.content,
      chunks: chunks.map((c) => ({
        chunkId: c.chunkId,
        chunkIndex: c.chunkIndex,
        sectionHeading: c.sectionHeading,
        text: c.text,
        charStart: c.charStart,
        charEnd: c.charEnd
      }))
    };
  }

  fuzzyCorrectToken(token) {
    if (this.vocabulary.has(token) || token.length < 4 || /\d/.test(token)) return token;
    const maxDist = token.length >= 7 ? 2 : 1;
    let best = token;
    let bestDist = maxDist + 1;
    for (const cand of this.vocabList) {
      if (Math.abs(cand.length - token.length) > maxDist) continue;
      if (cand[0] !== token[0] && cand[1] !== token[1]) continue;
      const d = levenshteinBounded(token, cand, maxDist);
      if (d < bestDist) {
        bestDist = d;
        best = cand;
        if (d === 1) break;
      }
    }
    return best;
  }

  detectSentiment(text) {
    const norm = normalizeText(text);
    for (const phrase of SENTIMENT_FRUSTRATED) {
      if (norm.includes(phrase)) return 'frustrated';
    }
    if (/[!]{2,}/.test(String(text || '')) && /\b(no|not|help|fix|missing|wrong|error)\b/i.test(norm)) {
      return 'frustrated';
    }
    return 'neutral';
  }

  reformulateQuery(rawQuery, history = [], memory = {}, role = 'auto') {
    const rawTrimmed = String(rawQuery || '').trim();
    const rawNorm = normalizeText(rawTrimmed);
    const rawTokens = tokenize(rawTrimmed);

    // Fuzzy typo correction
    const corrections = [];
    const correctedTokens = rawTokens.map((t) => {
      const fixed = this.fuzzyCorrectToken(t);
      if (fixed !== t) corrections.push({ from: t, to: fixed });
      return fixed;
    });

    const isFollowUp =
      rawTokens.length <= 5 ||
      FOLLOW_UP_SIGNALS.test(rawTrimmed) ||
      /\b(it|its|that|this|they|them|more|paid|fee|cost|long|duration|deadline|when|where|how)\b/i.test(rawTrimmed);

    const recentUserTopics = [];
    if (memory && memory.activeTopic) {
      recentUserTopics.push(memory.activeTopic);
    }
    if (Array.isArray(memory && memory.entities)) {
      recentUserTopics.push(...memory.entities.slice(0, 3));
    }

    // Pull lightweight context cues from last 2 turns
    const recentHistory = (Array.isArray(history) ? history : []).slice(-4);
    const histTokens = [];
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      const msg = recentHistory[i];
      if (msg && msg.role === 'user' && msg.content) {
        const toks = tokenize(msg.content).slice(0, 6);
        for (const tk of toks) {
          if (!correctedTokens.includes(tk) && !histTokens.includes(tk)) {
            histTokens.push(tk);
          }
        }
        if (histTokens.length >= 6) break;
      }
    }

    const addedContextTokens = [];
    if (isFollowUp && recentHistory.length > 0) {
      for (const cue of [...tokenize(recentUserTopics.join(' ')), ...histTokens]) {
        if (!correctedTokens.includes(cue) && addedContextTokens.length < 5) {
          addedContextTokens.push(cue);
        }
      }
    }

    const rewrittenQuery =
      addedContextTokens.length > 0
        ? `${rawTrimmed} [context: ${addedContextTokens.join(' ')}]`
        : rawTrimmed;

    return {
      originalQuery: rawTrimmed,
      normalizedQuery: rawNorm,
      rewrittenQuery,
      usedContext: addedContextTokens.length > 0,
      addedContextTokens,
      corrections,
      baseTokens: correctedTokens,
      searchTokens: [...correctedTokens, ...addedContextTokens],
      roleFilter: role || 'auto'
    };
  }

  retrieve(rawQuery, options = {}) {
    const t0 = performance.now();
    const {
      history = [],
      memory = {},
      mode = 'hybrid',
      topK = 4,
      minScore = 0.08,
      role = 'auto',
      queryEmbedding = null
    } = options;

    const clampedTopK = Math.max(1, Math.min(8, Number(topK) || 4));
    const clampedMinScore = Math.max(0.01, Math.min(0.85, Number(minScore) || 0.08));

    const reform = this.reformulateQuery(rawQuery, history, memory, role);
    const tRewrite = performance.now();

    const expandedWeights = expandTokensWithSynonyms(reform.searchTokens);
    const baseSet = new Set(reform.baseTokens);

    // Build query TF-IDF vector
    const qVecRaw = new Map();
    for (const [tok, w] of expandedWeights.entries()) {
      qVecRaw.set(`w:${tok}`, (qVecRaw.get(`w:${tok}`) || 0) + w);
    }
    for (let i = 0; i < reform.baseTokens.length - 1; i++) {
      const bg = `${reform.baseTokens[i]}_${reform.baseTokens[i + 1]}`;
      qVecRaw.set(`b:${bg}`, (qVecRaw.get(`b:${bg}`) || 0) + 0.85);
    }
    const qTrigrams = charTrigrams(reform.baseTokens);
    for (const tg of qTrigrams) {
      qVecRaw.set(tg, (qVecRaw.get(tg) || 0) + 0.45);
    }

    let qNormSq = 0;
    const qVec = new Map();
    for (const [k, v] of qVecRaw.entries()) {
      const w = (1 + Math.log(Math.max(0.001, v))) * (this.idf.get(k) || 1);
      qVec.set(k, w);
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq) || 1;

    // Score every chunk with BM25 and Vector Cosine
    const k1 = 1.5;
    const b = 0.75;
    const rawPhrase = reform.normalizedQuery.replace(/[?.,!]/g, '').trim();

    const scored = this.docStats.map((stat) => {
      // BM25 lexical score
      let bm25 = 0;
      const matchedTerms = [];
      for (const [term, qWeight] of expandedWeights.entries()) {
        const tf = stat.tf.get(term) || 0;
        if (tf <= 0) continue;
        const idf = this.idf.get(`lex:${term}`) || 0.5;
        const denom = tf + k1 * (1 - b + b * (stat.docLen / Math.max(1, this.avgDocLen)));
        const termScore = idf * ((tf * (k1 + 1)) / denom) * qWeight;
        bm25 += termScore;
        if (baseSet.has(term) || qWeight >= 0.5) {
          matchedTerms.push(term);
        }
      }

      // Vector cosine similarity (uses live Gemini embeddings if available, else local n-gram TF-IDF)
      let cosine = 0;
      const chunkEmbed = queryEmbedding && this.geminiEmbeddings.get(stat.chunk.chunkId);
      if (queryEmbedding && chunkEmbed) {
        cosine = cosineDense(queryEmbedding, chunkEmbed);
      } else {
        let dot = 0;
        for (const [key, qVal] of qVec.entries()) {
          const dVal = stat.vector.get(key);
          if (dVal) dot += qVal * dVal;
        }
        cosine = dot / (qNorm * stat.vecNorm);
      }

      // Domain metadata boosts
      let boost = 0;
      if (rawPhrase.length >= 6 && (stat.textNorm.includes(rawPhrase) || stat.headingNorm.includes(rawPhrase))) {
        boost += 0.16;
      }
      if (stat.chunk.roleTags.includes(role) && role !== 'auto') {
        boost += 0.04;
      }
      if (stat.chunk.isCustom) {
        // Gentle boost so freshly uploaded user documents surface naturally when relevant
        boost += matchedTerms.length > 0 ? 0.06 : 0;
      }
      if (memory && memory.activeDocId && stat.chunk.docId === memory.activeDocId && reform.usedContext) {
        boost += 0.05;
      }
      const uniqueHeadingHits = reform.baseTokens.filter((t) => stat.headingNorm.includes(t)).length;
      if (uniqueHeadingHits > 0) {
        boost += Math.min(0.14, uniqueHeadingHits * 0.05);
      }

      return {
        stat,
        bm25Raw: bm25,
        cosineRaw: cosine,
        boost,
        matchedTerms: Array.from(new Set(matchedTerms)).slice(0, 8)
      };
    });

    // Normalize BM25 to [0, 1] for transparent UI comparison
    const maxBm25 = Math.max(0.001, ...scored.map((s) => s.bm25Raw));
    for (const s of scored) {
      s.bm25Norm = s.bm25Raw / maxBm25;
    }

    // Independent rankings for Reciprocal Rank Fusion (RRF)
    const bm25Ranked = [...scored].sort((a, bItem) => bItem.bm25Raw - a.bm25Raw);
    const vecRanked = [...scored].sort((a, bItem) => bItem.cosineRaw - a.cosineRaw);
    const rrfK = 60;

    const bm25RankMap = new Map();
    const vecRankMap = new Map();
    bm25Ranked.forEach((s, idx) => bm25RankMap.set(s.stat.chunk.chunkId, idx + 1));
    vecRanked.forEach((s, idx) => vecRankMap.set(s.stat.chunk.chunkId, idx + 1));

    const maxRrf = (2 / (rrfK + 1));
    for (const s of scored) {
      const id = s.stat.chunk.chunkId;
      const rBm25 = bm25RankMap.get(id);
      const rVec = vecRankMap.get(id);
      const rrf = (1 / (rrfK + rBm25)) + (1 / (rrfK + rVec));
      s.bm25Rank = rBm25;
      s.vecRank = rVec;
      s.rrfRaw = rrf;
      s.rrfNorm = rrf / maxRrf;

      if (mode === 'bm25') {
        s.finalScore = Math.min(1, s.bm25Norm * 0.88 + s.boost);
        s.relevanceSignal = s.bm25Norm;
      } else if (mode === 'vector') {
        s.finalScore = Math.min(1, s.cosineRaw * 0.96 + s.boost);
        s.relevanceSignal = s.cosineRaw;
      } else {
        // Hybrid: combine normalized BM25, Vector Cosine, and RRF rank consensus
        s.finalScore = Math.min(1, s.rrfNorm * 0.42 + s.bm25Norm * 0.28 + s.cosineRaw * 0.22 + s.boost);
        s.relevanceSignal = Math.max(s.cosineRaw, s.bm25Norm * 0.65);
      }
    }

    const sortedAll = [...scored].sort((a, bItem) => bItem.finalScore - a.finalScore);
    const topCandidates = sortedAll.filter((s) => {
      const hasLexicalOrDenseMatch = s.matchedTerms.length > 0 || s.cosineRaw >= 0.14;
      if (!hasLexicalOrDenseMatch) return false;
      if (mode === 'bm25') return s.bm25Raw > 0 && s.finalScore >= clampedMinScore;
      if (mode === 'vector') return s.cosineRaw >= Math.max(0.06, clampedMinScore * 0.55);
      return s.finalScore >= clampedMinScore && (s.cosineRaw >= 0.08 || s.bm25Raw >= 0.45);
    });

    // Diversify slightly so a single doc doesn't monopolize all slots when another doc is close
    const selected = [];
    const docCounts = new Map();
    for (const cand of topCandidates) {
      if (selected.length >= clampedTopK) break;
      const dCount = docCounts.get(cand.stat.chunk.docId) || 0;
      if (dCount >= 2 && topCandidates.length > clampedTopK) continue;
      selected.push(cand);
      docCounts.set(cand.stat.chunk.docId, dCount + 1);
    }

    const tRetrieve = performance.now();

    const hits = selected.map((s, idx) => ({
      rank: idx + 1,
      citation: `[${idx + 1}]`,
      chunkId: s.stat.chunk.chunkId,
      docId: s.stat.chunk.docId,
      docTitle: s.stat.chunk.docTitle,
      filename: s.stat.chunk.filename,
      category: s.stat.chunk.category,
      sectionHeading: s.stat.chunk.sectionHeading,
      sourceUrl: s.stat.chunk.sourceUrl,
      cardHint: s.stat.chunk.cardHint,
      isCustom: s.stat.chunk.isCustom,
      text: s.stat.chunk.text,
      charStart: s.stat.chunk.charStart,
      charEnd: s.stat.chunk.charEnd,
      matchedTerms: s.matchedTerms,
      scores: {
        final: round3(s.finalScore),
        bm25: round3(s.bm25Norm),
        bm25Raw: round3(s.bm25Raw),
        bm25Rank: s.bm25Rank,
        vector: round3(s.cosineRaw),
        vectorRank: s.vecRank,
        rrf: round4(s.rrfRaw),
        boost: round3(s.boost)
      }
    }));

    return {
      mode,
      topK: clampedTopK,
      minScore: clampedMinScore,
      reformulation: reform,
      embeddingSource: queryEmbedding ? 'gemini-embedding' : 'local-ngram-tfidf',
      timings: {
        rewriteMs: round2(tRewrite - t0),
        retrieveMs: round2(tRetrieve - tRewrite)
      },
      hits,
      candidateCount: topCandidates.length
    };
  }

  synthesizeLocalAnswer(query, retrieval, style = 'mentor', sentiment = 'neutral') {
    const t0 = performance.now();
    const trimmed = String(query || '').trim();

    if (GREETING_PATTERNS.test(trimmed)) {
      return {
        answer:
          `Hello! I'm **IntelleBot**, the context-aware RAG assistant for **Code-A-Nova**.\n\n` +
          `I retrieve live answers from **${this.documents.length} indexed documents (${this.chunks.length} overlapping chunks)** using hybrid lexical + vector search, track multi-turn context across your conversation, and cite every claim inline.\n\n` +
          `Try asking about **internships & stipends**, **CUREX 2K27**, **certificate ID verification**, **client project budgets**, or upload your own \`.md\` / \`.txt\` document in the **Corpus** tab to query it instantly!`,
        citationsUsed: [],
        confidence: 1.0,
        grounded: true,
        abstained: false,
        card: null,
        followUps: [
          'What internships does Code-A-Nova offer?',
          'Tell me about CUREX 2K27 hackathon',
          'How do I verify my certificate?',
          'How does IntelleBot hybrid RAG work?'
        ],
        synthMs: round2(performance.now() - t0)
      };
    }

    if (THANKS_PATTERNS.test(trimmed)) {
      return {
        answer:
          `You're welcome! Happy to help you explore **Code-A-Nova**. Come back anytime with more questions, or test uploading new docs inside the **Knowledge Studio**.`,
        citationsUsed: [],
        confidence: 1.0,
        grounded: true,
        abstained: false,
        card: null,
        followUps: [
          'Compare internship tracks',
          'Client software services & budgets',
          'Open contact & escalation channels'
        ],
        synthMs: round2(performance.now() - t0)
      };
    }

    const hits = retrieval.hits;
    if (!hits || hits.length === 0) {
      return {
        answer:
          `I don't have enough grounded context in the indexed knowledge base to answer **"${trimmed.slice(0, 100)}"** reliably (no chunks cleared the minimum relevance threshold of \`${retrieval.minScore}\`).\n\n` +
          `To avoid hallucinating facts, I abstain when evidence is weak. You can:\n` +
          `- Rephrase with specific terms like *MERN internship*, *CUREX 2K27*, *certificate ID*, *NDA*, or *RAG pipeline*\n` +
          `- Lower the **Min Relevance** slider in the **Tuning** tab\n` +
          `- Upload a relevant \`.md\` / \`.txt\` file in the **Corpus** tab so I can index and cite it\n` +
          `- Reach the team directly at [code-a-nova.in/contact](https://code-a-nova.in/contact)`,
        citationsUsed: [],
        confidence: 0.12,
        grounded: false,
        abstained: true,
        card: sentiment === 'frustrated' ? 'escalation' : null,
        followUps: [
          'What internships are open?',
          'Verify a certificate ID format',
          'Contact Code-A-Nova support'
        ],
        synthMs: round2(performance.now() - t0)
      };
    }

    // Score individual sentences across retrieved chunks to synthesize a grounded, citation-linked reply
    const qTerms = new Set(expandTokensWithSynonyms(retrieval.reformulation.searchTokens).keys());
    const baseTerms = new Set(retrieval.reformulation.baseTokens);
    const sentences = [];

    for (const hit of hits) {
      const cleanedText = hit.text.replace(/\n+/g, ' ');
      const rawSentences = cleanedText
        .split(/(?<=[.!?])\s+(?=[A-Z0-9-•])|(?:\s+-\s+)/)
        .map((s) => s.replace(/^[-•\d.)\s]+/, '').trim())
        .filter((s) => s.length >= 24);

      for (const sent of rawSentences) {
        const sToks = tokenize(sent);
        let overlap = 0;
        let baseHits = 0;
        for (const st of sToks) {
          if (baseTerms.has(st)) {
            overlap += 2.2;
            baseHits += 1;
          } else if (qTerms.has(st)) {
            overlap += 0.9;
          }
        }
        const score = overlap + hit.scores.final * 2.5 + (baseHits > 0 ? 1.2 : 0);
        sentences.push({
          text: sent,
          citation: hit.citation,
          rank: hit.rank,
          docTitle: hit.docTitle,
          sectionHeading: hit.sectionHeading,
          score
        });
      }
    }

    sentences.sort((a, b) => b.score - a.score);
    const targetCount = style === 'concise' ? 3 : style === 'technical' ? 6 : 5;
    const chosen = [];
    const seen = new Set();
    for (const s of sentences) {
      const sig = s.text.slice(0, 42).toLowerCase();
      if (seen.has(sig)) continue;
      seen.add(sig);
      chosen.push(s);
      if (chosen.length >= targetCount) break;
    }

    // Ensure at least top 2 retrieved chunks are represented if we have >= 2 hits
    if (hits.length >= 2 && !chosen.some((s) => s.rank === 2)) {
      const backup = sentences.find((s) => s.rank === 2);
      if (backup) chosen.push(backup);
    }

    const usedCitations = Array.from(new Set(chosen.map((c) => c.rank))).sort((a, b) => a - b);
    const topScore = hits[0].scores.final;
    const confidence = Math.min(0.98, Math.max(0.32, round2(topScore * 0.85 + Math.min(0.18, hits.length * 0.05))));

    const empathyLead =
      sentiment === 'frustrated'
        ? "I understand how frustrating that can be — let's get this sorted out quickly using Code-A-Nova's verified guidance.\n\n"
        : '';

    let answer = '';
    if (style === 'concise') {
      answer =
        empathyLead +
        chosen.map((c) => `- ${ensurePeriod(c.text)} ${c.citation}`).join('\n');
    } else if (style === 'technical') {
      const sourcesLine = usedCitations.map((r) => `\`${hits[r - 1].chunkId}\` (${Math.round(hits[r - 1].scores.final * 100)}%)`).join(', ');
      answer =
        empathyLead +
        `**Grounded Technical Summary** _(mode: \`${retrieval.mode}\`, chunks: ${sourcesLine})_\n\n` +
        chosen.map((c) => `- **${c.sectionHeading}:** ${ensurePeriod(c.text)} ${c.citation}`).join('\n') +
        `\n\n> Context note: ${
          retrieval.reformulation.usedContext
            ? `Expanded follow-up with session memory tokens: ${retrieval.reformulation.addedContextTokens.map((t) => `\`${t}\``).join(', ')}.`
            : 'Direct query retrieval (no prior context expansion needed).'
        }`;
    } else {
      const primary = hits[0];
      const lead = `Based on **${primary.docTitle}** (*${primary.sectionHeading}*)${hits.length > 1 ? ` and ${hits.length - 1} related source${hits.length > 2 ? 's' : ''}` : ''}:`;
      const bullets = chosen.map((c) => `- ${ensurePeriod(c.text)} ${c.citation}`).join('\n');
      answer = `${empathyLead}${lead}\n\n${bullets}`;
      if (hits.some((h) => h.category === 'certificates')) {
        answer += `\n\n*Transparency note:* IntelleBot validates ID format only — official verification happens at [code-a-nova.in/contact](https://code-a-nova.in/contact).`;
      }
    }

    // Choose smart inline interactive card
    let card = null;
    if (sentiment === 'frustrated') {
      card = 'escalation';
    } else {
      const cardCandidate = hits.find((h) => h.cardHint && h.scores.final >= hits[0].scores.final * 0.72);
      card = cardCandidate ? cardCandidate.cardHint : null;
    }

    const followUps = buildFollowUps(hits[0].category, hits[0].docId, query);

    return {
      answer,
      citationsUsed: usedCitations,
      confidence,
      grounded: true,
      abstained: false,
      card,
      followUps,
      synthMs: round2(performance.now() - t0)
    };
  }

  updateMemory(prevMemory, query, retrieval) {
    const hits = retrieval.hits || [];
    if (hits.length === 0) return prevMemory || {};
    const primary = hits[0];
    const newEntities = Array.from(
      new Set([
        ...(retrieval.reformulation.baseTokens || []).slice(0, 4),
        ...tokenize(primary.sectionHeading).slice(0, 3)
      ])
    ).slice(0, 6);

    return {
      activeTopic: primary.category,
      activeDocId: primary.docId,
      activeDocTitle: primary.docTitle,
      entities: newEntities,
      turnCount: (Number(prevMemory && prevMemory.turnCount) || 0) + 1,
      lastQuery: String(query || '').slice(0, 120)
    };
  }
}

function buildFollowUps(category, docId, query) {
  const q = normalizeText(query);
  if (category === 'internships') {
    if (q.includes('stipend') || q.includes('paid')) {
      return ['How do I apply for MERN?', 'What is expected in Month 1?', 'How do I verify my certificate?'];
    }
    return ['Is it paid or unpaid?', 'How long does it last?', 'How do I submit Month 1 tasks?'];
  }
  if (category === 'certificates') {
    return ['My certificate is delayed — what now?', 'Contact Code-A-Nova support', 'How do I submit Month 1 tasks?'];
  }
  if (category === 'hackathons') {
    return ['Are internships offered to winners?', 'Official social channels', 'Free ATS AI Resume Builder'];
  }
  if (category === 'services') {
    return ['Do you sign an NDA?', 'What about post-launch maintenance?', 'Contact to start a project'];
  }
  if (category === 'architecture' || docId === 'doc-rag-architecture') {
    return ['Compare BM25 vs Vector vs Hybrid', 'What internships are open?', 'Tell me about CUREX 2K27'];
  }
  if (category === 'career-tools') {
    return ['How do I apply for internships?', '1:1 Engineering Mentorship', 'What is the MERN stack curriculum?'];
  }
  return ['Explore internship tracks', 'CUREX 2K27 hackathon details', 'Client software services'];
}

function cosineDense(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom ? dot / denom : 0;
}

function ensurePeriod(s) {
  const t = String(s || '').trim();
  if (!t) return '';
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}
function round3(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}
function round4(n) {
  return Math.round((Number(n) || 0) * 10000) / 10000;
}

module.exports = {
  RagEngine,
  chunkDocument,
  tokenize,
  normalizeText
};
