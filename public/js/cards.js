(function (root) {
  'use strict';

  const { escapeHtml } = root.IntelleMarkdown;

  function buildCard(cardType, bootstrap, context) {
    if (!cardType || !bootstrap) return null;

    if (cardType === 'internships') {
      const wrap = document.createElement('div');
      wrap.className = 'inline-card';
      const tracks = bootstrap.internshipTracks || [];
      wrap.innerHTML = `
        <div class="inline-card-head">
          <h4>Internship Tracks Comparison</h4>
          <span class="card-tag">Remote · 3 Mo</span>
        </div>
        <div class="track-grid">
          ${tracks
            .map(
              (t) => `
            <div class="track-box">
              <h5>${escapeHtml(t.role)}</h5>
              <div class="track-meta">${escapeHtml(t.schedule)}</div>
              <div class="track-stipend">${escapeHtml(t.stipend)}</div>
              <div class="track-meta">${escapeHtml(t.projects)}</div>
              <a class="track-link" href="${escapeHtml(t.link)}" target="_blank" rel="noopener noreferrer">View Unstop Listing →</a>
            </div>
          `
            )
            .join('')}
        </div>
      `;
      return wrap;
    }

    if (cardType === 'cert-checker') {
      const wrap = document.createElement('div');
      wrap.className = 'inline-card';
      wrap.innerHTML = `
        <div class="inline-card-head">
          <h4>Certificate ID Format Checker</h4>
          <span class="card-tag">Format Only</span>
        </div>
        <div class="cert-row">
          <input type="text" placeholder="e.g., CAN-2026-FS-0421" aria-label="Certificate ID" />
          <button type="button" class="primary-btn">Check</button>
        </div>
        <div class="cert-result-slot"></div>
      `;
      const input = wrap.querySelector('input');
      const btn = wrap.querySelector('button');
      const slot = wrap.querySelector('.cert-result-slot');

      const runCheck = async () => {
        const id = input.value.trim();
        try {
          const resp = await fetch(`/api/validate-cert?id=${encodeURIComponent(id)}`);
          const data = await resp.json();
          slot.innerHTML = `<div class="cert-result ${data.validFormat ? 'ok' : 'bad'}"><strong>${escapeHtml(data.normalized || 'Format Check')}:</strong> ${escapeHtml(data.message)}</div>`;
        } catch {
          slot.innerHTML = `<div class="cert-result bad">Unable to run format check right now.</div>`;
        }
      };

      btn.addEventListener('click', runCheck);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runCheck();
        }
      });
      return wrap;
    }

    if (cardType === 'services') {
      const catalog = bootstrap.serviceCatalog || [];
      const wrap = document.createElement('div');
      wrap.className = 'inline-card';
      wrap.innerHTML = `
        <div class="inline-card-head">
          <h4>Project Scope &amp; Budget Estimator</h4>
          <span class="card-tag">Client Brief</span>
        </div>
        <div class="svc-controls">
          <select class="svc-select" aria-label="Select service">
            ${catalog.map((s, idx) => `<option value="${idx}">${escapeHtml(s.name)}</option>`).join('')}
          </select>
          <select class="svc-nda" aria-label="NDA preference">
            <option value="Standard Discovery">Standard Discovery</option>
            <option value="NDA Requested Before Brief">Request NDA First</option>
          </select>
        </div>
        <div class="svc-summary"></div>
      `;
      const svcSelect = wrap.querySelector('.svc-select');
      const ndaSelect = wrap.querySelector('.svc-nda');
      const summary = wrap.querySelector('.svc-summary');

      const render = () => {
        const item = catalog[Number(svcSelect.value)] || catalog[0];
        if (!item) return;
        summary.innerHTML = `
          <div>
            <strong>${escapeHtml(item.name)}</strong> · ${escapeHtml(ndaSelect.value)}<br />
            <span style="color:var(--text-muted)">${escapeHtml(item.desc)}</span><br />
            <span style="font-family:var(--font-mono);color:var(--teal);font-size:11.5px;">Budget: ${escapeHtml(item.budgetHint)} · Timeline: ${escapeHtml(item.timeline)}</span>
          </div>
          <a class="primary-btn" style="text-decoration:none" href="https://code-a-nova.in/contact" target="_blank" rel="noopener noreferrer">Start Brief →</a>
        `;
      };
      svcSelect.addEventListener('change', render);
      ndaSelect.addEventListener('change', render);
      render();
      return wrap;
    }

    if (cardType === 'escalation') {
      const wrap = document.createElement('div');
      wrap.className = 'inline-card';
      const userPrompt = String((context && context.userQuery) || '').slice(0, 200);
      const draft = [
        'Category: Internship & Student / Technical Support',
        'Full Name: [Your Name]',
        'Registered Email: [Your Email]',
        `Summary: ${userPrompt || '[Describe your issue concisely]'}`,
        'Links / Reference ID: [GitHub URL, Hosted URL, or Certificate ID]'
      ].join('\n');

      wrap.innerHTML = `
        <div class="inline-card-head">
          <h4>Support Ticket Draft</h4>
          <span class="card-tag">Escalation</span>
        </div>
        <textarea class="ticket-draft" aria-label="Support ticket draft">${escapeHtml(draft)}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="primary-btn copy-ticket-btn">Copy Draft</button>
          <a class="secondary-btn" style="text-decoration:none" href="https://code-a-nova.in/contact" target="_blank" rel="noopener noreferrer">Open Contact Form →</a>
        </div>
      `;
      const ta = wrap.querySelector('textarea');
      const copyBtn = wrap.querySelector('.copy-ticket-btn');
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(ta.value).then(() => {
          copyBtn.textContent = 'Copied!';
          setTimeout(() => { copyBtn.textContent = 'Copy Draft'; }, 1600);
        });
      });
      return wrap;
    }

    if (cardType === 'rag-pipeline') {
      const wrap = document.createElement('div');
      wrap.className = 'inline-card';
      wrap.innerHTML = `
        <div class="inline-card-head">
          <h4>IntelleBot 7-Stage Hybrid RAG Flow</h4>
          <span class="card-tag">Live Pipeline</span>
        </div>
        <div class="pipeline-steps">
          <div class="pipe-node"><strong>01 · CHUNK</strong>520-char heading-aware overlap</div>
          <div class="pipe-node"><strong>02 · INDEX</strong>BM25 + n-gram TF-IDF vector</div>
          <div class="pipe-node"><strong>03 · REWRITE</strong>Multi-turn context resolution</div>
          <div class="pipe-node"><strong>04 · FUSE</strong>RRF rank consensus scoring</div>
          <div class="pipe-node"><strong>05 · GROUND</strong>Inline citations &amp; abstention</div>
        </div>
      `;
      return wrap;
    }

    return null;
  }

  root.IntelleCards = { buildCard };
})(window);
