'use strict';

const assert = require('node:assert/strict');
const Corpus = require('../data/corpus.js');
const { RagEngine } = require('../lib/rag.js');
const { validateCertificateId } = require('../lib/validators.js');

const rag = new RagEngine(Corpus.DOCUMENTS);
const overview = rag.getCorpusOverview();

assert.ok(overview.totalDocuments >= 10, 'Expected at least 10 core Code-A-Nova documents');
assert.ok(overview.totalChunks >= overview.totalDocuments, 'Expected chunking to split documents');

// 1. Typo-tolerant hybrid retrieval
const r1 = rag.retrieve('iternship stipned mern', { mode: 'hybrid', topK: 4 });
assert.ok(r1.hits.length >= 1, 'Typo query should retrieve relevant internship chunks');
assert.equal(r1.hits[0].category, 'internships', 'Top hit should be internships');

// 2. Multi-turn context reformulation test
const mem1 = rag.updateMemory({}, 'Tell me about the Full Stack MERN internship', r1);
const r2 = rag.retrieve('Is it paid?', {
  history: [
    { role: 'user', content: 'Tell me about the Full Stack MERN internship' },
    { role: 'assistant', content: 'Full Stack Developer Intern (MERN) is a 3-month remote track.' }
  ],
  memory: mem1,
  mode: 'hybrid',
  topK: 3
});
assert.equal(r2.reformulation.usedContext, true, 'Follow-up should trigger context expansion');
assert.ok(r2.hits.length >= 1, 'Expanded follow-up should retrieve grounded chunks');

// 3. Honest abstention guard test
const r3 = rag.retrieve('quantum teleportation recipes on mars 99812', { mode: 'hybrid', minScore: 0.25 });
const synth3 = rag.synthesizeLocalAnswer('quantum teleportation recipes on mars 99812', r3);
assert.equal(synth3.abstained, true, 'Unrelated query should trigger honest abstention');

// 4. Live document ingestion & retrieval test
const added = rag.addDocument({
  title: 'Spring 2027 Orientation Note',
  category: 'custom',
  content: '## Orientation Schedule\nThe Spring 2027 Code-A-Nova kickoff webinar happens every Saturday at 11:00 AM IST with mentor Q&A.'
});
assert.ok(added.chunksCreated >= 1, 'Custom doc should be chunked and indexed');
const r4 = rag.retrieve('Saturday kickoff webinar time', { mode: 'hybrid', topK: 3 });
assert.ok(r4.hits.some((h) => h.docId === added.document.id), 'Newly uploaded doc must be retrievable immediately');
rag.deleteDocument(added.document.id);

// 5. Certificate ID format validation
assert.equal(validateCertificateId('CAN-2026-FS-0421').validFormat, true);
assert.equal(validateCertificateId('bad').validFormat, false);

// 6. All three retrieval modes work cleanly
for (const mode of ['hybrid', 'bm25', 'vector']) {
  const res = rag.retrieve('CUREX 2K27 hackathon team size fee', { mode, topK: 3 });
  assert.ok(res.hits.length >= 1, `Mode ${mode} should retrieve CUREX 2K27 chunks`);
}

console.log(`PASS: All RAG smoke tests succeeded (${overview.totalDocuments} docs, ${overview.totalChunks} chunks, ${overview.vocabularySize} vocab terms).`);
