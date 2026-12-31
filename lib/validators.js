'use strict';

function validateCertificateId(rawId) {
  const cleaned = String(rawId || '').trim().toUpperCase();
  if (!cleaned) {
    return {
      validFormat: false,
      normalized: '',
      status: 'empty',
      message: 'Enter a certificate ID to check its format (for example: CAN-2026-FS-0421).'
    };
  }
  const standardPattern = /^(CAN|CODEANOVA|CN)[-_/]?(20\d{2})[-_/]?([A-Z0-9]{2,6})[-_/]?(\d{3,6})$/;
  const generalPattern = /^[A-Z0-9][A-Z0-9\-_/]{5,24}$/;

  const match = cleaned.match(standardPattern);
  if (match) {
    return {
      validFormat: true,
      normalized: cleaned,
      status: 'structured',
      parsed: {
        prefix: match[1],
        year: match[2],
        track: match[3],
        serial: match[4]
      },
      message: `Format matches the structured pattern (Year ${match[2]}, Track ${match[3]}). Official authenticity must be confirmed via code-a-nova.in/contact.`
    };
  }
  if (generalPattern.test(cleaned) && /\d/.test(cleaned)) {
    return {
      validFormat: true,
      normalized: cleaned,
      status: 'plausible',
      message: 'Alphanumeric format looks plausible, though it differs from the standard CAN-YYYY-TRACK-NNNN pattern. Verify officially at code-a-nova.in/contact.'
    };
  }
  return {
    validFormat: false,
    normalized: cleaned,
    status: 'invalid',
    message: 'Unrecognized format. Expected 6–25 alphanumeric characters containing digits (e.g., CAN-2026-FS-0421). Check for typos or extra spaces.'
  };
}

function sanitizeUrl(url) {
  const s = String(url || '').trim();
  if (!s) return null;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

module.exports = {
  validateCertificateId,
  sanitizeUrl
};
