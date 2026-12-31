(function (root) {
  'use strict';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInline(text) {
    let out = escapeHtml(text);

    // Inline code
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Bold
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    out = out.replace(/_([^_]+)_/g, '<em>$1</em>');
    // Markdown links (http/https only)
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
    // Interactive inline citation pills [1], [2], ...
    out = out.replace(/\[(\d{1,2})\]/g, (_, num) => {
      return `<button type="button" class="cite-pill" data-cite-rank="${num}" title="Inspect source [${num}]">${num}</button>`;
    });

    return out;
  }

  function renderMarkdown(md) {
    const src = String(md || '').replace(/\r\n/g, '\n');
    const blocks = [];
    const codeBlocks = [];

    // Protect fenced code blocks
    const replaced = src.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code>${escapeHtml(code.trimEnd())}</code></pre>`);
      return `\u0000CODE_${idx}\u0000`;
    });

    const lines = replaced.split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      const codeMatch = trimmed.match(/^\u0000CODE_(\d+)\u0000$/);
      if (codeMatch) {
        blocks.push(codeBlocks[Number(codeMatch[1])]);
        i++;
        continue;
      }

      if (/^#{1,4}\s+/.test(trimmed)) {
        blocks.push(`<h4>${formatInline(trimmed.replace(/^#{1,4}\s+/, ''))}</h4>`);
        i++;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('> ')) {
          quoteLines.push(formatInline(lines[i].trim().slice(2)));
          i++;
        }
        blocks.push(`<blockquote>${quoteLines.join('<br />')}</blockquote>`);
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^[-*•]\s+/, ''))}</li>`);
          i++;
        }
        blocks.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          i++;
        }
        blocks.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith('> ') &&
        !/^#{1,4}\s+/.test(lines[i].trim()) &&
        !/^\u0000CODE_(\d+)\u0000$/.test(lines[i].trim())
      ) {
        paraLines.push(formatInline(lines[i].trim()));
        i++;
      }
      blocks.push(`<p>${paraLines.join('<br />')}</p>`);
    }

    return `<div class="md-body">${blocks.join('')}</div>`;
  }

  root.IntelleMarkdown = { escapeHtml, renderMarkdown };
})(window);
