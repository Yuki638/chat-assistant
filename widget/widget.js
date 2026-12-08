// Yuki Works chat assistant — embeddable widget.
// Usage: <script type="module" src="widget/widget.js" data-yw-chat data-kb="kb/manifest.json"></script>
import { loadKnowledge, retrieve, decide, renderMarkdown, escapeHtml, ANSWER_AT, SUGGEST_AT } from './core.js';
import { buildIndex } from './model.js';

const tag = document.querySelector('script[data-yw-chat]');
const cfg = {
  kb: new URL(tag?.dataset.kb || 'kb/manifest.json', document.baseURI).href,
  answerAt: Number(tag?.dataset.answerAt) || ANSWER_AT,
  suggestAt: Number(tag?.dataset.suggestAt) || SUGGEST_AT,
  endpoint: tag?.dataset.endpoint || '',
};

const ICON = {
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6A.5.5 0 0 1 5 19.2V16h0a1 1 0 0 1-1-1z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/></svg>',
};

const CSS = `
:host { all: initial;
  --a: var(--yw-accent, #E2304A); --on-a: var(--yw-on-accent, #fff);
  --bg: var(--yw-bg, #0E0F13); --surface: var(--yw-surface, #1A1C22); --text: var(--yw-text, #fff);
  --muted: var(--yw-muted, #B4B6BE); --border: var(--yw-border, #2C2F37); --link: var(--yw-link, #FF7A8C);
  --user-bg: var(--yw-user-bg, #2A2C33); --user-text: var(--yw-user-text, #fff); --r: var(--yw-radius, 16px);
  font: 15px/1.5 var(--yw-font, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif); color: var(--text); }
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
button { font: inherit; color: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }
svg { width: 22px; height: 22px; display: block; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.launcher { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; width: 58px; height: 58px; border: 0;
  border-radius: 50%; background: var(--a); color: var(--on-a); display: grid; place-items: center;
  box-shadow: 0 8px 24px rgb(0 0 0 / .28); transition: transform .15s ease; }
.launcher:hover { transform: translateY(-2px); }
.launcher svg { width: 26px; height: 26px; }
.panel { position: fixed; right: 20px; bottom: 92px; z-index: 2147483001; width: min(390px, calc(100vw - 40px));
  height: min(620px, calc(100dvh - 120px)); display: flex; flex-direction: column; background: var(--bg);
  border: 1px solid var(--border); border-radius: var(--r); box-shadow: 0 18px 48px rgb(0 0 0 / .32); overflow: hidden;
  animation: rise .18s ease-out; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
header { display: flex; align-items: flex-start; gap: 12px; padding: 16px 16px 14px; border-bottom: 1px solid var(--border); }
header div { flex: 1; min-width: 0; }
h2 { margin: 0; font-size: 16px; font-weight: 650; }
.sub { margin: 2px 0 0; font-size: 13px; color: var(--muted); }
.close { width: 44px; height: 44px; margin: -8px -8px 0 0; border: 0; border-radius: 10px; background: transparent;
  display: grid; place-items: center; }
.close:hover { background: var(--surface); }
.log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; overscroll-behavior: contain; }
.msg { max-width: 92%; padding: 10px 14px; border-radius: 14px; overflow-wrap: anywhere; }
.msg p, .msg ul { margin: 0 0 8px; } .msg > :last-child, .msg blockquote > :last-child { margin-bottom: 0; }
.msg ul { padding-left: 20px; }
.bot { align-self: flex-start; background: var(--surface); border-bottom-left-radius: 4px; }
.user { align-self: flex-end; background: var(--user-bg); color: var(--user-text); border-bottom-right-radius: 4px; white-space: pre-wrap; }
.lead, .src, .meta { font-size: 13px; color: var(--muted); }
blockquote { margin: 0 0 10px; padding: 2px 0 2px 12px; border-left: 3px solid var(--a); }
a { color: var(--link); text-underline-offset: 2px; }
.rel { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.chip { border: 1px solid var(--border); background: var(--bg); border-radius: 999px; padding: 6px 12px; font-size: 13px;
  text-align: left; min-height: 32px; }
.chip:hover { border-color: var(--a); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 12px; }
.status { padding: 0 16px 10px; font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 8px; }
.status:empty { display: none; }
.dots { display: inline-flex; gap: 3px; } .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: blink 1s infinite; }
.dots i:nth-child(2) { animation-delay: .15s; } .dots i:nth-child(3) { animation-delay: .3s; }
@keyframes blink { 50% { opacity: .25; } }
form { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--border); }
input { flex: 1; min-width: 0; font: inherit; font-size: 16px; color: var(--text); background: var(--surface);
  border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; }
input::placeholder { color: var(--muted); opacity: 1; }
form button { width: 46px; border: 0; border-radius: 12px; background: var(--a); color: var(--on-a); display: grid; place-items: center; }
.note { margin: 0; padding: 0 16px 12px; font-size: 12px; color: var(--muted); }
@media (max-width: 480px) {
  .panel { inset: 0; width: auto; height: 100dvh; border-radius: 0; border: 0; }
  .launcher { right: 16px; bottom: 16px; }
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

const host = document.createElement('div');
host.id = 'yw-chat';
const root = host.attachShadow({ mode: 'open' });
root.innerHTML = `<style>${CSS}</style>
<button class="launcher" type="button" aria-expanded="false" aria-controls="panel" aria-label="Help chat">${ICON.chat}</button>
<section class="panel" id="panel" role="dialog" aria-labelledby="title" hidden>
  <header>
    <div><h2 id="title">Help assistant</h2><p class="sub">Answers only from our help pages, with the source.</p></div>
    <button class="close" type="button" aria-label="Close help chat">${ICON.close}</button>
  </header>
  <div class="log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div>
  <div class="status" role="status"></div>
  <div class="chips" role="group" aria-label="Suggested questions"></div>
  <form>
    <label class="sr" for="q">Your question</label>
    <input id="q" type="text" autocomplete="off" maxlength="300" placeholder="Ask a question…" required>
    <button type="submit" aria-label="Send question">${ICON.send}</button>
  </form>
  <p class="note">${cfg.endpoint ? 'Matching runs in your browser; matched passages are sent to our server to phrase the answer.' : 'Runs in your browser. Your questions are not sent anywhere.'}</p>
</section>`;
document.body.append(host);

const $ = (s) => root.querySelector(s);
const [launcher, panel, closeBtn, log, statusEl, chips, form, input] =
  ['.launcher', '.panel', '.close', '.log', '.status', '.chips', 'form', 'input'].map($);

let kbPromise, indexPromise, kb;

const loadKb = () =>
  (kbPromise ??= loadKnowledge(cfg.kb).then((k) => {
    kb = k;
    $('#title').textContent = `${k.manifest.name} help`;
    chips.innerHTML = (k.manifest.suggestions ?? []).map((s) => `<button class="chip" type="button">${escapeHtml(s)}</button>`).join('');
    return k;
  })).catch((e) => { kbPromise = null; throw e; });

// The embedding model is only fetched once the chat is opened; the browser caches it afterwards.
const loadIndex = () =>
  (indexPromise ??= loadKb().then((k) =>
    buildIndex(k.chunks, (p) => {
      if (p.status === 'progress' && p.file?.endsWith('.onnx') && busy)
        setStatus(`Loading the on-device search model (first time only)… ${Math.round(p.progress)}%`);
    }),
  )).catch((e) => { indexPromise = null; throw e; });

let busy = false;
const setStatus = (text) => {
  statusEl.innerHTML = text ? `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${escapeHtml(text)}</span>` : '';
};

function addMsg(cls, html) {
  const el = document.createElement('div');
  el.className = `msg ${cls}`;
  el.innerHTML = html;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

const sourceUrl = (anchor) => `${new URL(kb.manifest.pageUrl ?? './', cfg.kb).href.split('#')[0]}#${anchor}`;

function contactHtml() {
  const c = kb?.manifest.contact;
  return c ? `<a href="${escapeHtml(c.href)}">${escapeHtml(c.text)}</a>` : 'contact the team directly';
}

async function phrase(question, hits) {
  const res = await fetch(cfg.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      passages: hits.map(({ chunk, score }) => ({ heading: chunk.heading, text: chunk.body, source: sourceUrl(chunk.anchor), score })),
    }),
  });
  if (!res.ok) throw new Error(`Endpoint returned ${res.status}`);
  const { answer } = await res.json();
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('Endpoint returned no answer');
  return answer;
}

async function ask(question) {
  question = question.trim();
  if (!question || busy) return;
  busy = true;
  chips.hidden = true;
  addMsg('user', escapeHtml(question));
  setStatus('Searching the help pages…');
  try {
    const embedQuery = await loadIndex();
    setStatus('Searching the help pages…');
    const hits = retrieve(await embedQuery(question), kb.chunks, { threshold: cfg.suggestAt });
    const topicChips = (hs) => `<div class="rel">${hs.map((h) => `<button class="chip" type="button">${escapeHtml(h.chunk.heading)}</button>`).join('')}</div>`;
    const verdict = decide(hits, cfg);
    if (verdict === 'refuse') {
      addMsg('bot', `<p>I couldn't find that in the ${escapeHtml(kb.manifest.name)} help pages, so I won't guess.</p>
        <p>For anything else, ${contactHtml()}.</p>`);
      return;
    }
    if (verdict === 'suggest') {
      addMsg('bot', `<p>I'm not sure the help pages answer that, so I won't guess. These topics are the closest match:</p>
        ${topicChips(hits)}<p class="meta">If none of them fit, ${contactHtml()}.</p>`);
      return;
    }
    const [top, ...rest] = hits;
    const { chunk } = top;
    let body = `<blockquote>${renderMarkdown(chunk.body)}</blockquote>`;
    if (cfg.endpoint) {
      try { body = renderMarkdown(await phrase(question, hits)); } catch { /* fall back to quoting the passage */ }
    }
    addMsg('bot', `<p class="lead">From <strong>${escapeHtml(chunk.doc)} › ${escapeHtml(chunk.heading)}</strong></p>
      ${body}
      <p class="src">Source: <a href="${escapeHtml(sourceUrl(chunk.anchor))}" data-anchor="${escapeHtml(chunk.anchor)}">${escapeHtml(chunk.heading)}</a></p>
      ${rest.length ? `<p class="meta">Also related:</p>${topicChips(rest)}` : ''}`);
  } catch {
    addMsg('bot', `<p>Sorry, the assistant couldn't load right now. Please ${contactHtml()}.</p>`);
  } finally {
    busy = false;
    setStatus('');
  }
}

function open() {
  if (!panel.hidden) return input.focus();
  panel.hidden = false;
  launcher.setAttribute('aria-expanded', 'true');
  input.focus();
  loadKb().then(loadIndex).catch(() => {}); // warm up; errors surface on the first question
}

function close() {
  panel.hidden = true;
  launcher.setAttribute('aria-expanded', 'false');
  launcher.focus();
}

launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
closeBtn.addEventListener('click', close);
panel.addEventListener('keydown', (e) => e.key === 'Escape' && close());
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = input.value;
  input.value = '';
  ask(q);
});
root.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) return ask(chip.textContent);
  const a = e.target.closest('a[data-anchor]');
  const target = a && document.getElementById(a.dataset.anchor);
  if (!target) return;
  // Source is on this page: jump to it without reloading (and step out of the full-screen panel on phones).
  e.preventDefault();
  if (matchMedia('(max-width: 480px)').matches) close();
  location.hash = a.dataset.anchor;
  target.scrollIntoView({ block: 'start' });
});

window.YWChat = { open, close, ask: (q) => (open(), ask(q)) };
