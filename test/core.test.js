import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chunkMarkdown, retrieve, decide, embeddingTexts, renderMarkdown, slugify, ANSWER_AT, SUGGEST_AT } from '../widget/core.js';

test('chunkMarkdown: one chunk per ## heading, tagged with the # section', () => {
  const md = '# Rent\n\n## When is rent due?\n\nOn the 1st.\n\n## How do I pay?\n\nBank transfer.\n\n# Office\n\n## Hours?\n\n9 to 5.';
  const chunks = chunkMarkdown(md, { file: 'rent.md' });
  assert.deepEqual(chunks.map((c) => [c.doc, c.heading, c.body]), [
    ['Rent', 'When is rent due?', 'On the 1st.'],
    ['Rent', 'How do I pay?', 'Bank transfer.'],
    ['Office', 'Hours?', '9 to 5.'],
  ]);
  assert.equal(chunks[0].anchor, 'when-is-rent-due');
  assert.equal(chunks[0].file, 'rent.md');
  assert.equal(chunks[0].text, 'When is rent due?\nOn the 1st.', 'embedded text includes the question');
});

test('chunkMarkdown: text before any ## belongs to the # title; empty sections are dropped', () => {
  const chunks = chunkMarkdown('# About us\n\nWe rent homes.\n\n## Empty\n\n## Real\n\nYes.\r\n');
  assert.deepEqual(chunks.map((c) => c.heading), ['About us', 'Real']);
});

test('chunkMarkdown: long sections split on paragraphs, sharing heading and anchor', () => {
  const para = (ch) => ch.repeat(300);
  const chunks = chunkMarkdown(`## Long\n\n${para('a')}\n\n${para('b')}\n\n${para('c')}`, { maxChars: 700 });
  assert.equal(chunks.length, 2);
  assert.ok(chunks.every((c) => c.heading === 'Long' && c.anchor === 'long'));
  assert.deepEqual(chunks.map((c) => c.id), ['long-0', 'long-1']);
  assert.ok(chunks[0].body.length <= 700);
  assert.equal(chunks.map((c) => c.body).join('\n\n'), `${para('a')}\n\n${para('b')}\n\n${para('c')}`, 'no text lost');
});

test('chunkMarkdown: a single paragraph longer than maxChars stays whole', () => {
  const chunks = chunkMarkdown(`## Big\n\n${'x'.repeat(2000)}`, { maxChars: 700 });
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].body.length, 2000);
});

test('chunkMarkdown: the shipped knowledge base has 24 unique sections', () => {
  const manifest = JSON.parse(readFileSync(new URL('../kb/manifest.json', import.meta.url)));
  const chunks = manifest.docs.flatMap((f) => chunkMarkdown(readFileSync(new URL(`../kb/${f}`, import.meta.url), 'utf8'), { file: f }));
  const anchors = new Set(chunks.map((c) => c.anchor));
  assert.equal(anchors.size, 24);
  assert.equal(anchors.size, chunks.length, 'no section was split and no anchor collides');
});

const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const chunk = (anchor, ...vecs) => ({ anchor, vecs: vecs.map(unit) });

test('retrieve: returns nothing when no chunk reaches the threshold', () => {
  const chunks = [chunk('a', [1, 0, 0]), chunk('b', [0, 1, 0])];
  assert.deepEqual(retrieve(unit([0, 0, 1]), chunks, { threshold: 0.5 }), []);
});

test('retrieve: threshold is inclusive, results sorted by score', () => {
  const chunks = [chunk('low', [0.5, Math.sqrt(0.75)]), chunk('high', [1, 0]), chunk('none', [0, 1])];
  const hits = retrieve([1, 0], chunks, { threshold: 0.5 });
  assert.deepEqual(hits.map((h) => h.chunk.anchor), ['high', 'low']);
  assert.ok(Math.abs(hits[1].score - 0.5) < 1e-12);
});

test('retrieve: one hit per section, at most k', () => {
  const chunks = [chunk('a', [1, 0.1]), chunk('a', [1, 0]), chunk('b', [1, 0.2]), chunk('c', [1, 0.3]), chunk('d', [1, 0.4])];
  const hits = retrieve(unit([1, 0]), chunks, { threshold: 0.1, k: 3 });
  assert.deepEqual(hits.map((h) => h.chunk.anchor), ['a', 'b', 'c']);
  assert.equal(hits[0].score, 1, 'the best part of a split section is the one kept');
});

test('retrieve: a chunk scores as its best-matching vector', () => {
  const hits = retrieve([1, 0], [chunk('multi', [0, 1], [1, 0]), chunk('single', [1, 1])], { threshold: 0 });
  assert.deepEqual(hits.map((h) => [h.chunk.anchor, Math.round(h.score * 1000) / 1000]), [['multi', 1], ['single', 0.707]]);
});

test('decide: answer, suggest or refuse by the top score', () => {
  const at = (score) => decide([{ score }, { score: 0 }], { answerAt: 0.7, suggestAt: 0.6 });
  assert.equal(at(0.9), 'answer');
  assert.equal(at(0.7), 'answer', 'answer threshold is inclusive');
  assert.equal(at(0.69), 'suggest');
  assert.equal(at(0.6), 'suggest', 'suggest threshold is inclusive');
  assert.equal(at(0.59), 'refuse');
  assert.equal(decide([], { answerAt: 0.7, suggestAt: 0.6 }), 'refuse', 'no hits never answers');
});

test('decide: shipped thresholds keep a "not sure" band below answering', () => {
  assert.ok(SUGGEST_AT < ANSWER_AT);
  assert.equal(decide([{ score: ANSWER_AT }]), 'answer');
  assert.equal(decide([{ score: SUGGEST_AT }]), 'suggest');
});

test('embeddingTexts: whole chunk first, then each sentence under its heading', () => {
  const [c] = chunkMarkdown('## Pets?\n\nMany homes accept pets. Ask us in writing first, please.\n\n- Assistance animals are always allowed\n- ok');
  assert.deepEqual(embeddingTexts(c), [
    c.text,
    'Pets?\nMany homes accept pets.',
    'Pets?\nAsk us in writing first, please.',
    'Pets?\nAssistance animals are always allowed',
  ]);
});

test('renderMarkdown: escapes HTML and only links safe URLs', () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)> **ok**\n\n[bad](javascript:alert(1)) [good](mailto:a@example.com)');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('<strong>ok</strong>'));
  assert.ok(!html.includes('href="javascript'));
  assert.ok(html.includes('<a href="mailto:a@example.com">good</a>'));
});

test('renderMarkdown: lists and paragraphs', () => {
  assert.equal(renderMarkdown('Need:\n\n- a\n- b'), '<p>Need:</p><ul><li>a</li><li>b</li></ul>');
});

test('slugify', () => {
  assert.equal(slugify('When do I get my deposit back?'), 'when-do-i-get-my-deposit-back');
  assert.equal(slugify('Rent & deposits'), 'rent-deposits');
});
