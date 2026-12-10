# Case study: a front desk that shows its work

*A Yuki Works studio project. The business in the demo, Larkspur Lane, is a fictional letting agency; there is no client, and the site says so on every page.*

- **Live demo:** https://yuki638.github.io/chat-assistant/
- **Code:** https://github.com/Yuki638/chat-assistant
- **Threshold eval:** https://yuki638.github.io/chat-assistant/eval.html

![The front desk answers, and the exact sentences it quoted light up in the handbook beside it](shots/cover.jpg)

## The problem

Small businesses, such as letting agencies, answer the same questions all day: is there an application fee, how much is the deposit, can I have a pet, what counts as an emergency repair. A chat bubble on the website could take those, but the usual options have two problems for a small business:

1. **Made-up answers.** A general chatbot answers confidently even when the business never said anything on the subject. A wrong answer about deposits or notice periods causes real trouble.
2. **Running costs and keys.** Most chat widgets need a paid API, a server, and an API key to keep safe.

The first version of this project solved both: it only quotes the business's own help pages, runs fully in the browser, and refuses when nothing matches. But it looked like every other chat bubble on a plain white page, so the honesty was invisible: you had to take its word for it.

## The idea: make the honesty the show

The redesign puts the assistant next to the thing it reads. Larkspur Lane got a brand (a larkspur-spike mark, a printed-handbook look) and its tenant handbook is the page itself. The front desk sits beside it.

- **When it answers,** the page scrolls to the passage it quoted, and a highlighter runs across it sentence by sentence. A margin note records "Quoted by the front desk" with the match score. You can see that the answer is the handbook, word for word.
- **When it refuses,** you see it search. Every section's bar in the contents rail and in the desk's histogram fills to its score, and none crosses the line. A stamp reads "Nothing cleared 0.62. Not in the handbook, so no guess."
- **When it's not sure,** the near-misses get a dashed underline, and the desk offers them as topics instead of answering.

![Answer: the passage is highlighted in the handbook and the desk shows the score that cleared the line](shots/02-answer.png)

![Refusal: the scan comes back under the threshold and the desk says so](shots/03-refuses.png)

References I worked from are in [REFERENCES.md](REFERENCES.md): NotebookLM's inline citations, Hypothesis margin annotations, Tufte-style sidenotes, a real highlighter pen's uneven stroke, and Stripe Press and The Pudding for type and data-on-the-page.

### Typography and motion

- Bricolage Grotesque for headings, Source Serif 4 for the handbook text, IBM Plex Mono for scores and readouts. All three are self-hosted under the SIL Open Font License.
- Paper, ink, a single larkspur blue, and marker yellow, which is used only for quoted text.
- Motion is limited to what explains something: the scan, the scroll to the source, the highlighter stroke, the stamp. With reduced motion, all of it is replaced by the end state.

### Phone

On a phone the desk is a bottom sheet that rests as an input bar. Asking opens the sheet with the answer and the score histogram. Tapping the source lowers the sheet, scrolls to the passage and runs the highlighter.

![Phone: the page at rest, the desk sheet with an answer, and the quoted passage after tapping its source](shots/04-phone.png)

## How it's built

- **Chunking:** each `## Question` in the Markdown files is one entry, 24 in total. The handbook page renders from the same files, so the page and the desk can't disagree.
- **Embedding in the browser:** transformers.js runs `bge-small-en-v1.5` (quantised, about 34 MB, cached afterwards) in a Web Worker, so the page never stalls while it indexes. Every entry is embedded whole and sentence by sentence, and scores as its best-matching piece.
- **Deciding:** cosine similarity, then two thresholds: answer at 0.72, "not sure" at 0.62, refuse below that.
- **Widget to page:** the widget is still one `<script>` tag. It now has an inline mount mode (`data-mount`), `::part()` styling hooks, and events (`yw:search`, `yw:result` with every section's score, and a cancelable `yw:source`). The handbook page is an ordinary host page that listens to those events, so any site could build the same highlight.
- **Calibrating:** `eval.html` runs the real pipeline on 31 questions the handbook answers and 24 it doesn't (weather, mortgages, "write me a poem about rent", prompt-injection attempts). With the shipped thresholds:
  - in scope: 19 answered, 12 "not sure" with the right topic offered, 0 pointing to a wrong section;
  - out of scope: 0 answered, 8 "not sure", 16 refused.

  The chart on the page plots all 55 of these questions against the two lines.

![All 55 eval questions plotted by score, with the two thresholds](shots/05-honest.png)

- **Backend hook (optional, not deployed):** `data-endpoint` lets a business add an LLM later to phrase answers. Retrieval and the refuse decision stay in the browser, the server only gets the matched passages, and the source link stays under every answer. The README documents the request format.

## Stack and checks

Plain HTML, CSS and JavaScript modules (no build step) · transformers.js 4 with `Xenova/bge-small-en-v1.5` in a Web Worker · Node's built-in test runner (15 tests: chunking, retrieval, threshold decisions, safe Markdown rendering) · GitHub Pages.

- Checked at 1440 and 1600 px wide and at 375 and 390 px on phones, with and without reduced motion. No console errors.
- Lighthouse mobile on the live site: performance 98–100, accessibility 100, best practices 100, SEO 100.

A 14-second loop of the answer and refusal is in [`shots/loop.mp4`](shots/loop.mp4).

## Honest limitations

- **The thresholds were tuned on the same 55 questions they are reported on.** The numbers above are a sanity check, not a benchmark. Another business's content needs its own question set run through `eval.html`.
- **About 12 of 31 answerable questions get "not sure" instead of an answer.** Short or indirect wording ("Can I have a cat?", "the boiler is broken") scores below the answer threshold. The right topic is offered, but it is one extra tap. This is a deliberate trade for never answering the wrong question.
- **The first visit is slow to get ready.** The model is about 34 MB, and indexing the 24 entries sentence by sentence took about 16 seconds in a headless test browser. Later visits skip the download but still re-index. Precomputing the vectors at build time would remove that wait.
- **English only.** It quotes rather than writes, so it can't combine two passages into one answer without the optional backend.
- **Not used by a real business yet.** The agency, its handbook and its contact details were written for this showcase.
