(function () {
  'use strict';

  const { escapeHtml, renderMarkdown } = window.IntelleMarkdown;
  const { buildCard } = window.IntelleCards;

  const STORAGE_KEY = 'intellebot_threads_v1';
  const THEME_KEY = 'intellebot_theme_v1';

  const state = {
    bootstrap: null,
    threads: [],
    activeThreadId: null,
    selectedTraceMsgId: null,
    settings: {
      mode: 'hybrid',
      style: 'mentor',
      topK: 4,
      minScore: 0.08,
      role: 'auto'
    },
    slashIndex: 0,
    slashMatches: [],
    sending: false
  };

  // DOM refs
  const el = {
    appShell: document.getElementById('appShell'),
    sidebar: document.getElementById('sidebar'),
    inspector: document.getElementById('inspector'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    openSidebarBtn: document.getElementById('openSidebarBtn'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    toggleInspectorBtn: document.getElementById('toggleInspectorBtn'),
    closeInspectorBtn: document.getElementById('closeInspectorBtn'),
    newChatBtn: document.getElementById('newChatBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    historyList: document.getElementById('historyList'),
    roleSelect: document.getElementById('roleSelect'),
    navDocCount: document.getElementById('navDocCount'),
    sidebarCorpusStatus: document.getElementById('sidebarCorpusStatus'),
    topbarTitle: document.getElementById('topbarTitle'),
    modeChip: document.getElementById('modeChip'),
    memoryPill: document.getElementById('memoryPill'),
    memoryPillText: document.getElementById('memoryPillText'),
    exportBtn: document.getElementById('exportBtn'),
    engineFooterBadge: document.getElementById('engineFooterBadge'),
    welcomeScreen: document.getElementById('welcomeScreen'),
    starterGrid: document.getElementById('starterGrid'),
    statDocs: document.getElementById('statDocs'),
    statChunks: document.getElementById('statChunks'),
    statVocab: document.getElementById('statVocab'),
    statMode: document.getElementById('statMode'),
    chatScroll: document.getElementById('chatScroll'),
    messagesList: document.getElementById('messagesList'),
    composerForm: document.getElementById('composerForm'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
    attachDocBtn: document.getElementById('attachDocBtn'),
    chatFileInput: document.getElementById('chatFileInput'),
    voiceBtn: document.getElementById('voiceBtn'),
    slashMenu: document.getElementById('slashMenu'),
    traceContent: document.getElementById('traceContent'),
    topKRange: document.getElementById('topKRange'),
    topKVal: document.getElementById('topKVal'),
    minScoreRange: document.getElementById('minScoreRange'),
    minScoreVal: document.getElementById('minScoreVal'),
    memoryBox: document.getElementById('memoryBox'),
    resetMemoryBtn: document.getElementById('resetMemoryBtn'),
    corpusSearchInput: document.getElementById('corpusSearchInput'),
    inspectorCorpusList: document.getElementById('inspectorCorpusList'),
    quickAddDocBtn: document.getElementById('quickAddDocBtn'),
    studioAddDocBtn: document.getElementById('studioAddDocBtn'),
    studioCorpusCount: document.getElementById('studioCorpusCount'),
    studioFilterInput: document.getElementById('studioFilterInput'),
    studioDocGrid: document.getElementById('studioDocGrid'),
    sandboxForm: document.getElementById('sandboxForm'),
    sandboxQuery: document.getElementById('sandboxQuery'),
    sandboxGrid: document.getElementById('sandboxGrid'),
    refreshMetricsBtn: document.getElementById('refreshMetricsBtn'),
    metricsKpiGrid: document.getElementById('metricsKpiGrid'),
    metricsModeBars: document.getElementById('metricsModeBars'),
    metricsCategoryBars: document.getElementById('metricsCategoryBars'),
    metricsCorpusSummary: document.getElementById('metricsCorpusSummary'),
    addDocModal: document.getElementById('addDocModal'),
    closeAddDocModal: document.getElementById('closeAddDocModal'),
    cancelAddDocBtn: document.getElementById('cancelAddDocBtn'),
    addDocForm: document.getElementById('addDocForm'),
    fileDropZone: document.getElementById('fileDropZone'),
    modalFileInput: document.getElementById('modalFileInput'),
    browseModalFileBtn: document.getElementById('browseModalFileBtn'),
    docTitleInput: document.getElementById('docTitleInput'),
    docCategoryInput: document.getElementById('docCategoryInput'),
    docTagsInput: document.getElementById('docTagsInput'),
    docContentInput: document.getElementById('docContentInput'),
    addDocError: document.getElementById('addDocError'),
    docDetailModal: document.getElementById('docDetailModal'),
    closeDocDetailModal: document.getElementById('closeDocDetailModal'),
    docDetailTitle: document.getElementById('docDetailTitle'),
    docDetailMeta: document.getElementById('docDetailMeta'),
    docDetailBody: document.getElementById('docDetailBody'),
    toastRegion: document.getElementById('toastRegion')
  };

  function showToast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    el.toastRegion.appendChild(t);
    setTimeout(() => t.remove(), 2900);
  }

  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }

  function toggleTheme() {
    const curr = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = curr === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  }

  function loadThreads() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      state.threads = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(state.threads)) state.threads = [];
    } catch {
      state.threads = [];
    }
    if (state.threads.length > 0) {
      state.activeThreadId = state.threads[0].id;
    } else {
      createNewThread(false);
    }
  }

  function saveThreads() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.threads.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getActiveThread() {
    return state.threads.find((t) => t.id === state.activeThreadId) || null;
  }

  function createNewThread(switchView = true) {
    const thread = {
      id: `thr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: 'New Conversation',
      updatedAt: new Date().toISOString(),
      memory: {},
      messages: []
    };
    state.threads.unshift(thread);
    state.activeThreadId = thread.id;
    state.selectedTraceMsgId = null;
    saveThreads();
    if (switchView) switchMainView('chat');
    renderHistory();
    renderChat();
    renderMemoryUI();
    renderTrace(null);
    closeMobileDrawers();
    el.messageInput.focus();
  }

  function modeLabel(mode) {
    if (mode === 'bm25') return 'BM25 Lexical';
    if (mode === 'vector') return 'Vector Cosine';
    return 'Hybrid RRF';
  }

  function updateCorpusIndicators(corpus) {
    if (!corpus) return;
    if (state.bootstrap) state.bootstrap.corpus = corpus;
    el.navDocCount.textContent = corpus.totalDocuments;
    el.statDocs.textContent = corpus.totalDocuments;
    el.statChunks.textContent = corpus.totalChunks;
    el.statVocab.textContent = corpus.vocabularySize;
    el.studioCorpusCount.textContent = corpus.totalDocuments;
    el.sidebarCorpusStatus.textContent = `${corpus.totalDocuments} docs · ${corpus.totalChunks} chunks`;
    renderCorpusLists();
  }

  function renderHistory() {
    if (state.threads.length === 0) {
      el.historyList.innerHTML = `<div class="history-empty">No saved conversations yet.</div>`;
      return;
    }
    el.historyList.innerHTML = '';
    for (const thr of state.threads) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `history-item ${thr.id === state.activeThreadId ? 'active' : ''}`;
      btn.innerHTML = `<span>${escapeHtml(thr.title)}</span>`;
      btn.addEventListener('click', () => {
        state.activeThreadId = thr.id;
        const lastAssistant = [...thr.messages].reverse().find((m) => m.role === 'assistant' && m.trace);
        state.selectedTraceMsgId = lastAssistant ? lastAssistant.id : null;
        switchMainView('chat');
        renderHistory();
        renderChat();
        renderMemoryUI();
        renderTrace(lastAssistant || null);
        closeMobileDrawers();
      });
      el.historyList.appendChild(btn);
    }
  }

  function renderStarters() {
    const starters = (state.bootstrap && state.bootstrap.starters) || [];
    el.starterGrid.innerHTML = '';
    for (const s of starters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'starter-card';
      btn.innerHTML = `
        <span class="starter-tag">${escapeHtml(s.tag)}</span>
        <span class="starter-title">${escapeHtml(s.title)}</span>
        <span class="starter-prompt">${escapeHtml(s.prompt)}</span>
      `;
      btn.addEventListener('click', () => sendMessage(s.prompt));
      el.starterGrid.appendChild(btn);
    }
  }

  function renderMemoryUI() {
    const thr = getActiveThread();
    const mem = (thr && thr.memory) || {};
    if (!mem.activeTopic) {
      el.memoryPill.classList.remove('active');
      el.memoryPillText.textContent = 'Context: Fresh';
      el.memoryBox.textContent = 'No active topic memory yet. Ask a question to populate multi-turn context.';
    } else {
      el.memoryPill.classList.add('active');
      el.memoryPillText.textContent = `Context: ${mem.activeTopic} · ${mem.turnCount || 1}t`;
      el.memoryBox.innerHTML = [
        `Topic: <strong>${escapeHtml(mem.activeTopic)}</strong>`,
        `Primary Doc: ${escapeHtml(mem.activeDocTitle || mem.activeDocId || '—')}`,
        `Turns: ${escapeHtml(String(mem.turnCount || 1))}`,
        `Entities: ${escapeHtml((mem.entities || []).join(', ') || '—')}`
      ].join('<br />');
    }
  }

  function renderChat() {
    const thr = getActiveThread();
    const messages = (thr && thr.messages) || [];
    el.messagesList.innerHTML = '';

    if (messages.length === 0) {
      el.welcomeScreen.classList.remove('hidden');
      el.topbarTitle.textContent = 'IntelleBot Chat';
      return;
    }

    el.welcomeScreen.classList.add('hidden');
    el.topbarTitle.textContent = thr.title || 'IntelleBot Chat';

    messages.forEach((msg) => {
      const row = document.createElement('div');
      row.className = `msg-row ${msg.role}`;
      row.dataset.msgId = msg.id;

      if (msg.role === 'user') {
        row.innerHTML = `
          <div class="msg-bubble-wrap">
            <div class="msg-bubble">${escapeHtml(msg.content)}</div>
          </div>
        `;
        el.messagesList.appendChild(row);
        return;
      }

      if (msg.id === state.selectedTraceMsgId) {
        row.classList.add('selected-trace');
      }

      const avatar = document.createElement('div');
      avatar.className = 'msg-avatar';
      avatar.textContent = 'IB';

      const wrap = document.createElement('div');
      wrap.className = 'msg-bubble-wrap';

      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble';
      bubble.innerHTML = renderMarkdown(msg.content);

      // Attach citation pill click handlers
      bubble.querySelectorAll('.cite-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          const rank = Number(pill.dataset.citeRank);
          selectTraceForMessage(msg, rank);
        });
      });
      wrap.appendChild(bubble);

      // Inline interactive domain card
      if (msg.card) {
        const cardEl = buildCard(msg.card, state.bootstrap, { userQuery: msg.userQuery });
        if (cardEl) wrap.appendChild(cardEl);
      }

      // Grounding & micro-actions bar
      const meta = document.createElement('div');
      meta.className = 'msg-meta-bar';

      const srcCount = (msg.trace && msg.trace.sources && msg.trace.sources.length) || 0;
      const confPct = Math.round((Number(msg.confidence) || 0) * 100);
      const totalMs = (msg.trace && msg.trace.timings && msg.trace.timings.totalMs) || 0;

      const groundClass = msg.abstained ? 'abstain' : 'good';
      const groundLabel = msg.abstained
        ? 'Abstained · Low Match'
        : srcCount > 0
          ? `Grounded · ${confPct}% · ${srcCount} src`
          : 'Ready';

      meta.innerHTML = `
        <span class="ground-badge ${groundClass}">${groundLabel}</span>
        ${msg.trace && msg.trace.reformulation && msg.trace.reformulation.usedContext ? '<span class="context-badge">Context-Expanded</span>' : ''}
        <span>${totalMs} ms</span>
        <div class="msg-actions">
          ${msg.trace ? `<button type="button" class="micro-btn inspect-btn">Trace</button>` : ''}
          <button type="button" class="micro-btn copy-btn">Copy</button>
          <button type="button" class="micro-btn rate-btn ${msg.rating === 'up' ? 'active' : ''}" data-rate="up" title="Helpful">👍</button>
          <button type="button" class="micro-btn rate-btn ${msg.rating === 'down' ? 'active' : ''}" data-rate="down" title="Needs improvement">👎</button>
        </div>
      `;

      const inspectBtn = meta.querySelector('.inspect-btn');
      if (inspectBtn) inspectBtn.addEventListener('click', () => selectTraceForMessage(msg, null));

      const copyBtn = meta.querySelector('.copy-btn');
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(msg.content).then(() => showToast('Reply copied to clipboard.'));
      });

      meta.querySelectorAll('.rate-btn').forEach((rb) => {
        rb.addEventListener('click', async () => {
          const rating = rb.dataset.rate;
          msg.rating = rating;
          saveThreads();
          renderChat();
          try {
            await fetch('/api/feedback', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ rating })
            });
            showToast('Feedback recorded for this session.');
          } catch {
            // Non-blocking
          }
        });
      });

      wrap.appendChild(meta);

      // Follow-ups on the last message only
      if (Array.isArray(msg.followUps) && msg.followUps.length > 0 && msg.id === messages[messages.length - 1].id) {
        const fuRow = document.createElement('div');
        fuRow.className = 'followup-row';
        for (const q of msg.followUps.slice(0, 3)) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'followup-chip';
          chip.textContent = q;
          chip.addEventListener('click', () => sendMessage(q));
          fuRow.appendChild(chip);
        }
        wrap.appendChild(fuRow);
      }

      row.appendChild(avatar);
      row.appendChild(wrap);
      el.messagesList.appendChild(row);
    });

    el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
  }

  function selectTraceForMessage(msg, highlightRank) {
    state.selectedTraceMsgId = msg.id;
    document.querySelectorAll('.msg-row.assistant').forEach((r) => {
      r.classList.toggle('selected-trace', r.dataset.msgId === msg.id);
    });
    renderTrace(msg, highlightRank);
    openInspectorTab('trace');
    if (window.innerWidth <= 1140) {
      el.inspector.classList.add('open');
      el.drawerBackdrop.classList.add('open');
    } else {
      el.appShell.classList.remove('inspector-collapsed');
    }
  }

  function renderTrace(msg, highlightRank = null) {
    if (!msg || !msg.trace) {
      el.traceContent.innerHTML = `
        <div class="trace-empty">
          <div class="trace-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6M8 11h6"/></svg>
          </div>
          <p>Send a message to inspect the full <strong>RAG retrieval trace</strong> — query reformulation, session memory, BM25 vs. vector scores, and grounded chunk excerpts.</p>
        </div>
      `;
      return;
    }

    const tr = msg.trace;
    const ref = tr.reformulation || {};
    const t = tr.timings || {};
    const sources = tr.sources || [];

    const correctionsHtml =
      Array.isArray(ref.corrections) && ref.corrections.length > 0
        ? `<div class="trace-ctx-highlight">Typo fix: ${ref.corrections.map((c) => `${escapeHtml(c.from)} → ${escapeHtml(c.to)}`).join(', ')}</div>`
        : '';

    const contextHtml = ref.usedContext
      ? `<div class="trace-ctx-highlight">Expanded w/ context: +${escapeHtml((ref.addedContextTokens || []).join(', '))}</div>`
      : '';

    const sourcesHtml =
      sources.length === 0
        ? `<div class="trace-card"><div class="trace-card-label">Retrieved Chunks</div><div class="trace-query-text" style="color:var(--text-muted)">No chunks cleared threshold (${escapeHtml(String(tr.minScore))}). Abstention guard activated.</div></div>`
        : sources
            .map((s) => {
              const bm25Pct = Math.round((s.scores.bm25 || 0) * 100);
              const vecPct = Math.round((s.scores.vector || 0) * 100);
              const finalPct = Math.round((s.scores.final || 0) * 100);
              const isHighlighted = highlightRank === s.rank;
              return `
                <div class="chunk-hit ${isHighlighted ? 'pulse' : ''}" id="traceChunk-${s.rank}">
                  <div class="chunk-hit-head">
                    <span class="chunk-rank">[${s.rank}]</span>
                    <span class="chunk-title">${escapeHtml(s.docTitle)}</span>
                    <span class="chunk-score-badge">${finalPct}%</span>
                  </div>
                  <div class="chunk-sub">${escapeHtml(s.sectionHeading)} · ${escapeHtml(s.chunkId)}</div>
                  <div class="score-bars">
                    <span>BM25</span>
                    <div class="sbar-track"><div class="sbar-fill bm25" style="width:${bm25Pct}%"></div></div>
                    <span>#${s.scores.bm25Rank}</span>
                    <span>Vector</span>
                    <div class="sbar-track"><div class="sbar-fill vec" style="width:${vecPct}%"></div></div>
                    <span>#${s.scores.vectorRank}</span>
                  </div>
                  <div class="chunk-excerpt">${escapeHtml(s.text)}</div>
                  ${
                    s.matchedTerms && s.matchedTerms.length
                      ? `<div class="term-chips">${s.matchedTerms.map((term) => `<span class="term-chip">${escapeHtml(term)}</span>`).join('')}</div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('');

    el.traceContent.innerHTML = `
      <div class="trace-card">
        <div class="trace-card-label">
          <span>Query Reformulation</span>
          <span>${escapeHtml(modeLabel(tr.mode))}</span>
        </div>
        <div class="trace-query-text"><strong>Original:</strong> ${escapeHtml(ref.originalQuery || '')}</div>
        ${ref.usedContext ? `<div class="trace-query-text" style="font-size:11.5px;color:var(--text-secondary)"><strong>Rewritten:</strong> ${escapeHtml(ref.rewrittenQuery || '')}</div>` : ''}
        ${correctionsHtml}
        ${contextHtml}
      </div>

      <div class="trace-card">
        <div class="trace-card-label">
          <span>Pipeline Latency</span>
          <span>${escapeHtml(tr.embeddingSource || 'local')}</span>
        </div>
        <div class="timing-grid">
          <div class="timing-cell"><span>Rewrite</span><strong>${t.rewriteMs ?? 0}ms</strong></div>
          <div class="timing-cell"><span>Retrieve</span><strong>${t.retrieveMs ?? 0}ms</strong></div>
          <div class="timing-cell"><span>Synth</span><strong>${t.synthesizeMs ?? 0}ms</strong></div>
          <div class="timing-cell"><span>Total</span><strong>${t.totalMs ?? 0}ms</strong></div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:9px;">
        <div class="trace-card-label" style="padding:0 2px;">
          <span>Retrieved Chunks (${sources.length}/${tr.topK})</span>
          <span>${tr.candidateCount || 0} matched</span>
        </div>
        ${sourcesHtml}
      </div>
    `;

    if (highlightRank) {
      const target = document.getElementById(`traceChunk-${highlightRank}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  async function sendMessage(rawText) {
    const text = String(rawText || el.messageInput.value || '').trim();
    if (!text || state.sending) return;

    const thr = getActiveThread();
    if (!thr) return;

    el.messageInput.value = '';
    el.messageInput.style.height = 'auto';
    closeSlashMenu();
    switchMainView('chat');

    const userMsg = {
      id: `m-u-${Date.now().toString(36)}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    };
    thr.messages.push(userMsg);
    if (thr.title === 'New Conversation') {
      thr.title = text.length > 38 ? `${text.slice(0, 36)}…` : text;
    }
    thr.updatedAt = new Date().toISOString();
    renderHistory();
    renderChat();

    // Temporary thinking indicator
    const thinkRow = document.createElement('div');
    thinkRow.className = 'msg-row assistant';
    thinkRow.innerHTML = `
      <div class="msg-avatar">IB</div>
      <div class="msg-bubble-wrap">
        <div class="msg-bubble"><div class="thinking-dots"><span></span><span></span><span></span></div></div>
      </div>
    `;
    el.messagesList.appendChild(thinkRow);
    el.chatScroll.scrollTop = el.chatScroll.scrollHeight;

    state.sending = true;
    el.sendBtn.disabled = true;

    try {
      const historyPayload = thr.messages.slice(-8, -1).map((m) => ({
        role: m.role,
        content: m.content
      }));

      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          memory: thr.memory || {},
          style: state.settings.style,
          mode: state.settings.mode,
          role: state.settings.role,
          topK: state.settings.topK,
          minScore: state.settings.minScore
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Chat request failed.');

      const botMsg = {
        id: `m-a-${Date.now().toString(36)}`,
        role: 'assistant',
        userQuery: text,
        content: data.answer,
        confidence: data.confidence,
        grounded: data.grounded,
        abstained: data.abstained,
        card: data.card,
        followUps: data.followUps,
        generator: data.generator,
        trace: data.trace,
        createdAt: new Date().toISOString()
      };
      thr.messages.push(botMsg);
      thr.memory = data.memory || thr.memory;
      state.selectedTraceMsgId = botMsg.id;
      saveThreads();
      renderChat();
      renderMemoryUI();
      renderTrace(botMsg);
    } catch (err) {
      thinkRow.remove();
      showToast(err.message || 'Could not reach IntelleBot server.');
    } finally {
      state.sending = false;
      el.sendBtn.disabled = false;
    }
  }

  function renderCorpusLists() {
    const docs = (state.bootstrap && state.bootstrap.corpus && state.bootstrap.corpus.documents) || [];
    const qInsp = (el.corpusSearchInput.value || '').toLowerCase().trim();
    const qStudio = (el.studioFilterInput.value || '').toLowerCase().trim();

    // Right inspector compact list
    const inspFiltered = docs.filter(
      (d) => !qInsp || d.title.toLowerCase().includes(qInsp) || d.category.toLowerCase().includes(qInsp) || (d.tags || []).some((t) => t.toLowerCase().includes(qInsp))
    );
    el.inspectorCorpusList.innerHTML = '';
    for (const d of inspFiltered) {
      const item = document.createElement('div');
      item.className = 'corpus-item';
      item.innerHTML = `
        <div class="corpus-item-top">
          <button type="button" class="corpus-item-title">${escapeHtml(d.title)}</button>
          <span class="doc-cat ${d.isCustom ? 'custom' : ''}">${escapeHtml(d.isCustom ? 'custom' : d.category)}</span>
        </div>
        <div class="corpus-item-meta">${d.chunkCount} chunks · ${d.charCount} chars · ${escapeHtml(d.filename)}</div>
      `;
      item.querySelector('.corpus-item-title').addEventListener('click', () => openDocDetail(d.id));
      el.inspectorCorpusList.appendChild(item);
    }

    // Full Knowledge Studio grid
    const studioFiltered = docs.filter(
      (d) => !qStudio || d.title.toLowerCase().includes(qStudio) || d.category.toLowerCase().includes(qStudio) || (d.tags || []).some((t) => t.toLowerCase().includes(qStudio))
    );
    el.studioDocGrid.innerHTML = '';
    for (const d of studioFiltered) {
      const card = document.createElement('div');
      card.className = 'doc-card';
      card.innerHTML = `
        <div class="doc-card-head">
          <h4>${escapeHtml(d.title)}</h4>
          <span class="doc-cat ${d.isCustom ? 'custom' : ''}">${escapeHtml(d.isCustom ? 'custom' : d.category)}</span>
        </div>
        <div class="doc-meta">${d.chunkCount} chunks · ${d.charCount} chars · updated ${escapeHtml(d.updatedAt || '')}</div>
        <div class="term-chips">${(d.tags || []).slice(0, 5).map((t) => `<span class="term-chip">${escapeHtml(t)}</span>`).join('')}</div>
        <div class="doc-card-actions">
          <button type="button" class="secondary-btn view-chunks-btn">Inspect Chunks</button>
          ${d.isCustom ? `<button type="button" class="danger-btn del-doc-btn">Delete</button>` : ''}
        </div>
      `;
      card.querySelector('.view-chunks-btn').addEventListener('click', () => openDocDetail(d.id));
      const delBtn = card.querySelector('.del-doc-btn');
      if (delBtn) delBtn.addEventListener('click', () => deleteDocument(d.id));
      el.studioDocGrid.appendChild(card);
    }
  }

  async function openDocDetail(docId) {
    try {
      const resp = await fetch(`/api/documents/${encodeURIComponent(docId)}`);
      const doc = await resp.json();
      if (!resp.ok) throw new Error(doc.error || 'Could not load document.');
      el.docDetailTitle.textContent = doc.title;
      el.docDetailMeta.textContent = `${doc.filename} · ${doc.chunkCount} chunks · ${doc.charCount} chars · category: ${doc.category}`;
      el.docDetailBody.innerHTML = (doc.chunks || [])
        .map(
          (c) => `
          <div class="chunk-preview-card">
            <div class="chunk-preview-head">
              <span>${escapeHtml(c.chunkId)} · ${escapeHtml(c.sectionHeading)}</span>
              <span>chars ${c.charStart}–${c.charEnd}</span>
            </div>
            <div class="chunk-preview-body">${escapeHtml(c.text)}</div>
          </div>
        `
        )
        .join('');
      el.docDetailModal.hidden = false;
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteDocument(docId) {
    try {
      const resp = await fetch(`/api/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Delete failed.');
      updateCorpusIndicators(data.corpus);
      showToast('Custom document removed & index rebuilt.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function indexDocumentPayload(payload) {
    const resp = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Indexing failed.');
    updateCorpusIndicators(data.corpus);
    showToast(`Indexed "${data.document.title}" into ${data.chunksCreated} chunks!`);
    return data;
  }

  function handleFileRead(file, target) {
    if (!file) return;
    if (file.size > 120000) {
      showToast('File must be smaller than 120 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const content = String(reader.result || '').trim();
      const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      if (target === 'modal') {
        el.docTitleInput.value = el.docTitleInput.value || baseTitle;
        el.docContentInput.value = content;
        showToast(`Loaded ${file.name} (${content.length} chars).`);
      } else {
        try {
          await indexDocumentPayload({
            title: baseTitle || 'Uploaded Document',
            filename: file.name,
            category: 'custom',
            content
          });
          openInspectorTab('corpus');
        } catch (err) {
          showToast(err.message);
        }
      }
    };
    reader.readAsText(file);
  }

  async function runSandboxCompare(e) {
    e.preventDefault();
    const query = el.sandboxQuery.value.trim();
    if (!query) return;
    el.sandboxGrid.innerHTML = `<div class="empty-inline">Comparing BM25, Vector Cosine, and Hybrid RRF…</div>`;
    try {
      const resp = await fetch('/api/retrieve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          compare: true,
          topK: state.settings.topK,
          minScore: state.settings.minScore,
          role: state.settings.role
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Comparison failed.');

      const cols = [
        { key: 'bm25', label: 'BM25 Lexical' },
        { key: 'vector', label: 'Vector Cosine' },
        { key: 'hybrid', label: 'Hybrid RRF' }
      ];
      el.sandboxGrid.innerHTML = cols
        .map((c) => {
          const res = data[c.key];
          const hits = (res && res.hits) || [];
          return `
            <div class="sandbox-col">
              <div class="sandbox-col-head">
                <span>${c.label}</span>
                <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">${res.timings.retrieveMs}ms</span>
              </div>
              ${
                hits.length === 0
                  ? `<div class="sandbox-hit" style="color:var(--text-muted)">No hits above threshold.</div>`
                  : hits
                      .map(
                        (h) => `
                        <div class="sandbox-hit">
                          <strong>[${h.rank}] ${escapeHtml(h.docTitle)}</strong>
                          <div style="color:var(--text-secondary);font-size:11px;margin-bottom:3px">${escapeHtml(h.sectionHeading)}</div>
                          <span>Score ${Math.round(h.scores.final * 100)}% · bm25:${h.scores.bm25} vec:${h.scores.vector}</span>
                        </div>
                      `
                      )
                      .join('')
              }
            </div>
          `;
        })
        .join('');
    } catch (err) {
      el.sandboxGrid.innerHTML = `<div class="empty-inline">${escapeHtml(err.message)}</div>`;
    }
  }

  async function refreshMetrics() {
    try {
      const resp = await fetch('/api/metrics');
      const m = await resp.json();
      el.metricsKpiGrid.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Queries Processed</div><div class="kpi-value">${m.totalQueries}</div><div class="kpi-sub">${m.contextExpandedQueries} context-expanded</div></div>
        <div class="kpi-card"><div class="kpi-label">Grounding Rate</div><div class="kpi-value">${m.groundingRate}%</div><div class="kpi-sub">${m.abstainedReplies} abstained safely</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Latency</div><div class="kpi-value">${m.avgLatencyMs}ms</div><div class="kpi-sub">End-to-end RAG</div></div>
        <div class="kpi-card"><div class="kpi-label">Session Feedback</div><div class="kpi-value">${m.feedback.up}/${m.feedback.down}</div><div class="kpi-sub">Helpful / Needs fix</div></div>
      `;

      const modeEntries = Object.entries(m.modeCounts || {});
      const maxMode = Math.max(1, ...modeEntries.map(([, v]) => v));
      el.metricsModeBars.innerHTML = modeEntries
        .map(
          ([k, v]) => `
          <div class="bar-row">
            <span>${escapeHtml(modeLabel(k))}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / maxMode) * 100)}%"></div></div>
            <span class="mono-val">${v}</span>
          </div>
        `
        )
        .join('');

      const catEntries = Object.entries(m.categoryCounts || {}).sort((a, b) => b[1] - a[1]);
      if (catEntries.length === 0) {
        el.metricsCategoryBars.innerHTML = `<div style="color:var(--text-muted);font-size:12.5px">Send a few chat queries to populate domain analytics.</div>`;
      } else {
        const maxCat = Math.max(1, ...catEntries.map(([, v]) => v));
        el.metricsCategoryBars.innerHTML = catEntries
          .map(
            ([k, v]) => `
            <div class="bar-row">
              <span>${escapeHtml(k)}</span>
              <div class="bar-track"><div class="bar-fill" style="background:var(--teal);width:${Math.round((v / maxCat) * 100)}%"></div></div>
              <span class="mono-val">${v}</span>
            </div>
          `
          )
          .join('');
      }

      const c = m.corpus || {};
      el.metricsCorpusSummary.innerHTML = `
        <div class="cfg-box"><span>Total Documents</span><strong>${c.totalDocuments || 0}</strong></div>
        <div class="cfg-box"><span>Custom Uploaded</span><strong>${c.customDocuments || 0}</strong></div>
        <div class="cfg-box"><span>Indexed Chunks</span><strong>${c.totalChunks || 0}</strong></div>
        <div class="cfg-box"><span>Vocabulary Terms</span><strong>${c.vocabularySize || 0}</strong></div>
        <div class="cfg-box"><span>Chunk Window</span><strong>${c.chunkSize} / ${c.chunkOverlap}</strong></div>
      `;
    } catch {
      showToast('Failed to load session analytics.');
    }
  }

  function switchMainView(viewName) {
    document.querySelectorAll('.nav-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === viewName);
    });
    document.getElementById('viewChat').classList.toggle('active', viewName === 'chat');
    document.getElementById('viewStudio').classList.toggle('active', viewName === 'studio');
    document.getElementById('viewMetrics').classList.toggle('active', viewName === 'metrics');

    if (viewName === 'studio') {
      el.topbarTitle.textContent = 'Knowledge Studio';
      renderCorpusLists();
    } else if (viewName === 'metrics') {
      el.topbarTitle.textContent = 'RAG Analytics';
      refreshMetrics();
    } else {
      const thr = getActiveThread();
      el.topbarTitle.textContent = (thr && thr.messages.length && thr.title) || 'IntelleBot Chat';
    }
    closeMobileDrawers();
  }

  function openInspectorTab(tabName) {
    document.querySelectorAll('.itab').forEach((b) => {
      const active = b.dataset.tab === tabName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('paneTrace').classList.toggle('active', tabName === 'trace');
    document.getElementById('paneTuning').classList.toggle('active', tabName === 'tuning');
    document.getElementById('paneCorpus').classList.toggle('active', tabName === 'corpus');
  }

  function closeMobileDrawers() {
    el.sidebar.classList.remove('open');
    el.inspector.classList.remove('open');
    el.drawerBackdrop.classList.remove('open');
  }

  function updateSlashMenu() {
    const val = el.messageInput.value;
    if (!val.startsWith('/') || val.includes(' ')) {
      closeSlashMenu();
      return;
    }
    const cmds = (state.bootstrap && state.bootstrap.slashCommands) || [];
    state.slashMatches = cmds.filter((c) => c.command.startsWith(val.toLowerCase()));
    if (state.slashMatches.length === 0) {
      closeSlashMenu();
      return;
    }
    state.slashIndex = Math.min(state.slashIndex, state.slashMatches.length - 1);
    el.slashMenu.innerHTML = state.slashMatches
      .map(
        (c, idx) => `
        <button type="button" class="slash-item ${idx === state.slashIndex ? 'active' : ''}" data-idx="${idx}">
          <code>${escapeHtml(c.command)}</code>
          <span>${escapeHtml(c.label)}</span>
        </button>
      `
      )
      .join('');
    el.slashMenu.querySelectorAll('.slash-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = state.slashMatches[Number(btn.dataset.idx)];
        if (cmd) sendMessage(cmd.prompt);
      });
    });
    el.slashMenu.classList.add('open');
  }

  function closeSlashMenu() {
    el.slashMenu.classList.remove('open');
    state.slashMatches = [];
    state.slashIndex = 0;
  }

  function exportTranscript() {
    const thr = getActiveThread();
    if (!thr || thr.messages.length === 0) {
      showToast('Start a conversation first to export.');
      return;
    }
    const md = [
      `# ${thr.title}`,
      `_Exported from IntelleBot (Code-A-Nova Context-Aware RAG)_`,
      '',
      ...thr.messages.map((m) => `### ${m.role === 'user' ? 'User' : 'IntelleBot'}\n\n${m.content}\n`)
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `intellebot-${thr.id}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Transcript exported as Markdown.');
  }

  function setupVoiceInput() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      el.voiceBtn.style.display = 'none';
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    let active = false;

    rec.onstart = () => {
      active = true;
      el.voiceBtn.classList.add('listening');
    };
    rec.onend = () => {
      active = false;
      el.voiceBtn.classList.remove('listening');
    };
    rec.onresult = (e) => {
      const transcript = e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript;
      if (transcript) {
        el.messageInput.value = transcript;
        el.messageInput.focus();
      }
    };
    el.voiceBtn.addEventListener('click', () => {
      if (active) rec.stop();
      else rec.start();
    });
  }

  function bindEvents() {
    el.themeToggleBtn.addEventListener('click', toggleTheme);
    el.newChatBtn.addEventListener('click', () => createNewThread(true));
    el.clearHistoryBtn.addEventListener('click', () => {
      state.threads = [];
      createNewThread(true);
      showToast('Conversation history cleared.');
    });

    el.roleSelect.addEventListener('change', () => {
      state.settings.role = el.roleSelect.value;
      showToast(`Audience context: ${el.roleSelect.options[el.roleSelect.selectedIndex].text}`);
    });

    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.addEventListener('click', () => switchMainView(btn.dataset.view));
    });

    document.querySelectorAll('.itab').forEach((btn) => {
      btn.addEventListener('click', () => openInspectorTab(btn.dataset.tab));
    });

    el.openSidebarBtn.addEventListener('click', () => {
      el.sidebar.classList.add('open');
      el.drawerBackdrop.classList.add('open');
    });
    el.closeSidebarBtn.addEventListener('click', closeMobileDrawers);
    el.closeInspectorBtn.addEventListener('click', closeMobileDrawers);
    el.drawerBackdrop.addEventListener('click', closeMobileDrawers);

    el.toggleInspectorBtn.addEventListener('click', () => {
      if (window.innerWidth <= 1140) {
        const opening = !el.inspector.classList.contains('open');
        el.inspector.classList.toggle('open', opening);
        el.drawerBackdrop.classList.toggle('open', opening);
      } else {
        el.appShell.classList.toggle('inspector-collapsed');
      }
    });

    el.memoryPill.addEventListener('click', () => {
      openInspectorTab('tuning');
      if (window.innerWidth <= 1140) {
        el.inspector.classList.add('open');
        el.drawerBackdrop.classList.add('open');
      } else {
        el.appShell.classList.remove('inspector-collapsed');
      }
    });

    el.exportBtn.addEventListener('click', exportTranscript);

    // Tuning controls
    document.querySelectorAll('#modeSegmented button').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('#modeSegmented button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        state.settings.mode = b.dataset.mode;
        el.modeChip.textContent = modeLabel(state.settings.mode);
        el.statMode.textContent = modeLabel(state.settings.mode);
      });
    });

    document.querySelectorAll('#styleSegmented button').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('#styleSegmented button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        state.settings.style = b.dataset.style;
      });
    });

    el.topKRange.addEventListener('input', () => {
      state.settings.topK = Number(el.topKRange.value);
      el.topKVal.textContent = String(state.settings.topK);
    });
    el.minScoreRange.addEventListener('input', () => {
      state.settings.minScore = Number(el.minScoreRange.value);
      el.minScoreVal.textContent = state.settings.minScore.toFixed(2);
    });
    el.resetMemoryBtn.addEventListener('click', () => {
      const thr = getActiveThread();
      if (thr) {
        thr.memory = {};
        saveThreads();
        renderMemoryUI();
        showToast('Context memory reset for this thread.');
      }
    });

    // Composer
    el.composerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage();
    });
    el.messageInput.addEventListener('input', () => {
      el.messageInput.style.height = 'auto';
      el.messageInput.style.height = `${Math.min(150, el.messageInput.scrollHeight)}px`;
      updateSlashMenu();
    });
    el.messageInput.addEventListener('keydown', (e) => {
      if (el.slashMenu.classList.contains('open')) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.slashIndex = (state.slashIndex + 1) % state.slashMatches.length;
          updateSlashMenu();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.slashIndex = (state.slashIndex - 1 + state.slashMatches.length) % state.slashMatches.length;
          updateSlashMenu();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const cmd = state.slashMatches[state.slashIndex];
          if (cmd) sendMessage(cmd.prompt);
          return;
        }
        if (e.key === 'Escape') {
          closeSlashMenu();
          return;
        }
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    // Quick attach file in chat
    el.attachDocBtn.addEventListener('click', () => el.chatFileInput.click());
    el.chatFileInput.addEventListener('change', () => {
      if (el.chatFileInput.files && el.chatFileInput.files[0]) {
        handleFileRead(el.chatFileInput.files[0], 'chat');
        el.chatFileInput.value = '';
      }
    });

    // Corpus filtering & Studio
    el.corpusSearchInput.addEventListener('input', renderCorpusLists);
    el.studioFilterInput.addEventListener('input', renderCorpusLists);
    el.sandboxForm.addEventListener('submit', runSandboxCompare);
    el.refreshMetricsBtn.addEventListener('click', refreshMetrics);

    // Add Doc Modal
    const openAddModal = () => {
      el.addDocError.hidden = true;
      el.addDocForm.reset();
      el.addDocModal.hidden = false;
      el.docTitleInput.focus();
    };
    el.quickAddDocBtn.addEventListener('click', openAddModal);
    el.studioAddDocBtn.addEventListener('click', openAddModal);
    el.closeAddDocModal.addEventListener('click', () => { el.addDocModal.hidden = true; });
    el.cancelAddDocBtn.addEventListener('click', () => { el.addDocModal.hidden = true; });
    el.browseModalFileBtn.addEventListener('click', () => el.modalFileInput.click());
    el.modalFileInput.addEventListener('change', () => {
      if (el.modalFileInput.files && el.modalFileInput.files[0]) {
        handleFileRead(el.modalFileInput.files[0], 'modal');
        el.modalFileInput.value = '';
      }
    });
    el.fileDropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.fileDropZone.classList.add('dragover');
    });
    el.fileDropZone.addEventListener('dragleave', () => el.fileDropZone.classList.remove('dragover'));
    el.fileDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.fileDropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileRead(e.dataTransfer.files[0], 'modal');
      }
    });
    el.addDocForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.addDocError.hidden = true;
      try {
        const tags = el.docTagsInput.value
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        await indexDocumentPayload({
          title: el.docTitleInput.value.trim(),
          category: el.docCategoryInput.value,
          tags: tags.length ? tags : undefined,
          content: el.docContentInput.value.trim()
        });
        el.addDocModal.hidden = true;
      } catch (err) {
        el.addDocError.textContent = err.message;
        el.addDocError.hidden = false;
      }
    });

    el.closeDocDetailModal.addEventListener('click', () => { el.docDetailModal.hidden = true; });

    // Global shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        createNewThread(true);
      }
      if (e.key === 'Escape') {
        el.addDocModal.hidden = true;
        el.docDetailModal.hidden = true;
        closeSlashMenu();
        closeMobileDrawers();
      }
    });

    setupVoiceInput();
  }

  async function init() {
    loadTheme();
    loadThreads();
    bindEvents();

    try {
      const resp = await fetch('/api/bootstrap');
      state.bootstrap = await resp.json();
      updateCorpusIndicators(state.bootstrap.corpus);
      renderStarters();
      const modeText =
        state.bootstrap.engineMode === 'hybrid-rag-gemini'
          ? 'Grounded Hybrid RAG · Live AI'
          : 'Grounded Hybrid RAG · Local';
      el.engineFooterBadge.textContent = modeText;
    } catch {
      el.sidebarCorpusStatus.textContent = 'Offline · Retry';
    }

    renderHistory();
    renderChat();
    renderMemoryUI();
    const thr = getActiveThread();
    const lastTraceMsg = thr && [...thr.messages].reverse().find((m) => m.role === 'assistant' && m.trace);
    renderTrace(lastTraceMsg || null);
  }

  init();
})();
