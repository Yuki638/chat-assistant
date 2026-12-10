// Pure, dependency-free logic shared by the widget, the demo page and the tests.

// Calibrated for bge-small-en-v1.5 on the demo knowledge base with eval.html (see README).
export const ANSWER_AT = 0.72; // quote the passage as the answer
export const SUGGEST_AT = 0.62; // below ANSWER_AT: say "not sure" and offer the closest topics; below this: plain "I don't know"

export const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-');

/**
 * Split one Markdown file into retrieval chunks.
 * "# Title" sets the section a chunk belongs to; every "## Heading" starts a chunk.
 * A body longer than maxChars is split on blank lines into parts that share the heading.
 */
export function chunkMarkdown(md, { file = '', maxChars = 700 } = {}) {
  const chunks = [];
  let doc = file;
  let heading = null;
  let lines = [];

  const flush = () => {
    const body = lines.join('\n').trim();
    lines = [];
    if (!body) return;
    const title = heading ?? doc;
    const anchor = slugify(title);
    packParagraphs(body, maxChars).forEach((part, i) =>
      chunks.push({ id: `${anchor}-${i}`, anchor, file, doc, heading: title, body: part, text: `${title}\n${part}` }),
    );
  };

  for (const line of md.replace(/\r\n?/g, '\n').split('\n')) {
    const h1 = /^#\s+(.+)/.exec(line);
    const h2 = /^##\s+(.+)/.exec(line);
    if (h1 || h2) {
      flush();
      if (h1) [doc, heading] = [h1[1].trim(), null];
      else heading = h2[1].trim();
    } else lines.push(line);
  }
  flush();
  return chunks;
}

function packParagraphs(body, maxChars) {
  const parts = [];
  let cur = '';
  for (const p of body.split(/\n\s*\n/)) {
    if (cur && cur.length + p.length + 2 > maxChars) {
      parts.push(cur);
      cur = p;
    } else cur = cur ? `${cur}\n\n${p}` : p;
  }
  if (cur) parts.push(cur);
  return parts;
}

/** Texts to embed for one chunk: the whole chunk, plus each sentence under its heading (scored by the best one). */
export const embeddingTexts = (chunk) => [
  chunk.text,
  ...chunk.body
    .split(/(?<=[.!?:])\s+|\n+/)
    .map((s) => s.replace(/^[-*]\s+/, '').trim())
    .filter((s) => s.length > 20)
    .map((s) => `${chunk.heading}\n${s}`),
];

export const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/**
 * Score every section against a unit-length query vector, best first. Each chunk carries `vecs`
 * (unit-length vectors of its embeddingTexts) and scores as its best match; a section split into
 * several chunks appears once, with its best chunk.
 */
export function rank(queryVec, chunks) {
  const seen = new Set();
  return chunks
    .map((chunk) => ({ chunk, score: Math.max(...chunk.vecs.map((v) => dot(queryVec, v))) }))
    .sort((a, b) => b.score - a.score)
    .filter((h) => !seen.has(h.chunk.anchor) && seen.add(h.chunk.anchor));
}

/** At most k sections from rank() scoring at or above threshold, best first. */
export const retrieve = (queryVec, chunks, { threshold = SUGGEST_AT, k = 3 } = {}) =>
  rank(queryVec, chunks).filter((h) => h.score >= threshold).slice(0, k);

/**
 * What the assistant may do with the hits:
 * "answer" (quote the top passage), "suggest" (say it is not sure, offer topics), or "refuse".
 */
export function decide(hits, { answerAt = ANSWER_AT, suggestAt = SUGGEST_AT } = {}) {
  const top = hits[0]?.score ?? -Infinity;
  return top >= answerAt ? 'answer' : top >= suggestAt ? 'suggest' : 'refuse';
}

/** Fetch the manifest and every Markdown file it lists, and chunk them. */
export async function loadKnowledge(manifestUrl) {
  const get = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
    return res;
  };
  const manifest = await (await get(manifestUrl)).json();
  const texts = await Promise.all(manifest.docs.map(async (f) => (await get(new URL(f, manifestUrl))).text()));
  return { manifest, chunks: texts.flatMap((md, i) => chunkMarkdown(md, { file: manifest.docs[i] })) };
}

export const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const inline = (s) =>
  escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|tel:|#|\.{0,2}\/)[^)\s]*)\)/g, '<a href="$2">$1</a>');

/** Minimal, escaping Markdown renderer: paragraphs, "- " lists, **bold**, [links](safe-url). */
export function renderMarkdown(md) {
  return md
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.every((l) => /^[-*]\s+/.test(l)))
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('')}</ul>`;
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('');
}
