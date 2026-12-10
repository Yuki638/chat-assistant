# Chat assistant: answers only from your own content

An embeddable website chat widget a business adds with one `<script>` tag. It answers **only** from that business's own help pages, quotes and links the exact passage it used, and says when it doesn't know instead of guessing. Everything runs in the visitor's browser: no server, no API key.

**Live demo:** https://yuki638.github.io/chat-assistant/ (Larkspur Lane Rentals is a fictional business made up for the demo)
**Threshold eval:** https://yuki638.github.io/chat-assistant/eval.html

A Yuki Works studio project, not client work.

## Add it to a site

```html
<script type="module" src="widget/widget.js" data-yw-chat data-kb="kb/manifest.json"></script>
```

| Attribute | Default | What it does |
| --- | --- | --- |
| `data-kb` | `kb/manifest.json` | Knowledge manifest, relative to the page |
| `data-answer-at` | `0.72` | Score at or above which the top passage is quoted as the answer |
| `data-suggest-at` | `0.62` | Score at or above which it says "not sure" and offers the closest topics; below it, it says it doesn't know |
| `data-endpoint` | none | Optional backend that phrases answers (see below) |
| `data-mount` | none | CSS selector of an element to render the chat inside, with no launcher (the demo's desk uses this) |

`window.YWChat.open()`, `.close()` and `.ask(question)` are available for buttons on the page.

### Events

The widget dispatches events on `document`, so the host page can react to what it found. The demo uses them to highlight the quoted passage and draw the score bars.

| Event | `detail` | |
| --- | --- | --- |
| `yw:search` | `{ question }` | A question was sent |
| `yw:result` | `{ question, verdict, answerAt, suggestAt, hits, sections }` | `verdict` is `answer`, `suggest`, `refuse` or `error`; `sections` holds every section's best score, `hits` the passages shown |
| `yw:source` | `{ anchor }` | A source link was clicked. Cancelable: call `preventDefault()` to handle the jump yourself |

## The knowledge base

A folder of Markdown files plus a manifest:

```json
{
  "name": "Larkspur Lane Rentals",
  "pageUrl": "../",
  "contact": { "text": "email hello@example.com or call 555-0100", "href": "mailto:hello@example.com" },
  "suggestions": ["Is there an application fee?"],
  "docs": ["applying.md", "rent-and-deposits.md"]
}
```

In each file, `# Title` names a section and every `## Question` starts an entry. Source links go to `pageUrl#slug-of-the-question` (`pageUrl` is relative to the manifest), so the page that shows the FAQ should give each entry that id. The demo page renders the same files and does this.

## How it works

1. **Chunking** (`widget/core.js`): each `##` entry becomes a chunk. Long entries are split on paragraphs.
2. **Embedding** (`widget/model.js`, in a Web Worker `widget/embed-worker.js` so the page never stalls): when the chat is first opened or focused, [transformers.js](https://github.com/huggingface/transformers.js) loads `bge-small-en-v1.5` (quantised, about 34 MB, cached by the browser afterwards). Each chunk is embedded whole and sentence by sentence, and scores as its best match.
3. **Deciding** (`decide` in `core.js`): the top cosine similarity picks one of three replies:
   - at or above `answer-at`: quote the passage word for word, with a link to its source;
   - at or above `suggest-at`: say it is not sure and offer the closest topics as buttons;
   - below that: say it doesn't know and give the contact route.

   The quoted passage is the answer, so the widget cannot state anything the business didn't write.

The thresholds were calibrated with `eval.html`, which runs the real pipeline on 31 questions the help pages answer and 24 they don't. Current result: of the 31 in scope, 19 answered and 12 "not sure" with the right topic offered, none pointed to a wrong section. Of the 24 out of scope, none answered, 8 "not sure", 16 refused. The thresholds were tuned on these same questions, so treat this as a sanity check, not a benchmark. A different knowledge base should be re-checked with its own questions.

## Optional backend hook (bring your own LLM later)

Quoting passages verbatim is safe but can read stiffly. To have an LLM phrase the answer, set `data-endpoint`. Retrieval and the answer/suggest/refuse decision still run in the browser. The endpoint is only called when the widget would answer anyway, and it only gets the matched passages:

```http
POST /your-endpoint
Content-Type: application/json

{ "question": "How much is the deposit?",
  "passages": [ { "heading": "How much is the security deposit?", "text": "The deposit is equal to…", "source": "https://…#how-much-is-the-security-deposit", "score": 0.79 } ] }
```

It must return `{ "answer": "…markdown…" }`. The widget still shows the source link under the answer, and falls back to quoting the passage if the call fails. A minimal server (any runtime; the key stays on the server, never in the page):

```js
// e.g. a serverless function. LLM_API_KEY lives in the host's secret store.
export async function handler(req) {
  const { question, passages } = await req.json();
  const context = passages.map((p, i) => `[${i + 1}] ${p.heading}\n${p.text}`).join('\n\n');
  const prompt = `Answer the customer's question using ONLY the passages below. If they do not answer it, say you don't know.\n\n${context}\n\nQuestion: ${question}`;
  const answer = await callYourLlm(prompt, process.env.LLM_API_KEY); // provider of your choice
  return Response.json({ answer });
}
```

When an endpoint is set, the widget's footer note changes to say that matched passages are sent to the server. Rate-limit the endpoint and cap `question` length server-side: it is a public URL.

## Accessibility

Launcher with `aria-expanded`, a labelled non-modal dialog, `role="log"` for messages and `role="status"` for loading. Focus moves to the input on open and back to the launcher on Escape or close. The scrollable log is keyboard-focusable. Reduced motion turns off animations. The panel goes full screen under 480 px wide. Lighthouse (mobile) on the demo page: accessibility, best practices and SEO 100, performance 95+.

## Theming

The widget lives in a shadow root, so page CSS can't break it. It reads these CSS variables from the page: `--yw-accent`, `--yw-on-accent`, `--yw-bg`, `--yw-surface`, `--yw-text`, `--yw-muted`, `--yw-border`, `--yw-link`, `--yw-user-bg`, `--yw-user-text`, `--yw-radius`, `--yw-font`. With none set it uses the Yuki Works dark theme. `--yw-font-display` and `--yw-font-mono` set the title and readout fonts. Check text contrast when you change them.

For deeper changes, the panel exposes `::part()` names: `launcher`, `panel`, `header`, `title`, `sub`, `log`, `status`, `chips`, `form`, `input`, `send`, `note`, `msg`, `bot`, `user`, `chip`, `quote`, `readout`.

## Develop

```sh
npm test              # chunking, retrieval, thresholds, safe Markdown (node --test, no dependencies)
npx serve .           # or any static server
```

There is no build step. The files in this folder are what GitHub Pages serves. The demo's fonts (Bricolage Grotesque, Source Serif 4, IBM Plex Mono, all SIL OFL) were copied into `fonts/` from the `@fontsource` npm packages listed in `package.json`.

## Limitations

- First open downloads about 34 MB (model plus runtime) from jsDelivr and Hugging Face. Later visits use the browser cache. On slow phones, indexing the knowledge base takes a few seconds.
- English only (the model is English).
- Without a backend it quotes passages rather than writing a sentence that combines several of them.
- Chunk vectors are recomputed on each visit. Fine for dozens of entries; for hundreds, precompute them at build time.
- After the model loads, Chrome DevTools lists two "issues" from the ONNX runtime (SharedArrayBuffer and a deprecated feature check). They are not console errors and don't affect behaviour.

## License

MIT © Yuki Works
