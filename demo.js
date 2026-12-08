// Demo host page only: renders the same knowledge files the widget reads, and wires the demo buttons.
import { loadKnowledge, renderMarkdown, escapeHtml } from './widget/core.js';

for (const b of document.querySelectorAll('[data-open-chat]')) b.addEventListener('click', () => window.YWChat?.open());
for (const b of document.querySelectorAll('[data-ask]')) b.addEventListener('click', () => window.YWChat?.ask(b.textContent));

const themeBtns = document.querySelectorAll('[data-theme-btn]');
for (const b of themeBtns)
  b.addEventListener('click', () => {
    document.documentElement.dataset.theme = b.dataset.themeBtn;
    themeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });

const list = document.getElementById('faq-list');
try {
  const { chunks } = await loadKnowledge(new URL('kb/manifest.json', document.baseURI));
  const sections = new Map();
  for (const c of chunks) {
    if (!sections.has(c.anchor)) sections.set(c.anchor, { ...c, parts: [] });
    sections.get(c.anchor).parts.push(c.body);
  }
  const byDoc = Map.groupBy(sections.values(), (s) => s.doc);
  list.innerHTML = [...byDoc]
    .map(([doc, secs]) => `<div class="doc"><h3>${escapeHtml(doc)}</h3>${secs
      .map((s) => `<article id="${escapeHtml(s.anchor)}" tabindex="-1"><h4>${escapeHtml(s.heading)}</h4>${renderMarkdown(s.parts.join('\n\n'))}</article>`)
      .join('')}</div>`)
    .join('');
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
} catch {
  list.innerHTML = '<p>The help pages could not be loaded. Please refresh the page.</p>';
}
