# Case study: a help assistant that only says what the business wrote

*A Yuki Works studio project. The business in the demo, Larkspur Lane Rentals, is fictional; there is no client.*

- **Live demo:** https://yuki638.github.io/chat-assistant/
- **Code:** https://github.com/Yuki638/chat-assistant
- **Threshold eval:** https://yuki638.github.io/chat-assistant/eval.html

![Answer quoted from the help pages, with its source](shots/01-answer-with-source.png)

## The problem

Small businesses, such as letting agencies, answer the same questions all day: is there an application fee, how much is the deposit, can I have a pet, what counts as an emergency repair. A chat bubble on the website could take those, but the usual options have two problems for a small business:

1. **Made-up answers.** A general chatbot will answer confidently even when the business never said anything on the subject. A wrong answer about deposits or notice periods causes real trouble.
2. **Running costs and keys.** Most chat widgets need a paid API, a server, and an API key to keep safe.

## What it does

- Added to any site with one `<script>` tag. The business's knowledge is a folder of Markdown FAQ files.
- Answers by **quoting the matching passage word for word** and linking to the exact section it came from. On the demo page, the link jumps to that entry and highlights it.
- Has three replies, decided by how close the best match is:
  - close enough: answer, with the source;
  - borderline: "I'm not sure the help pages answer that, so I won't guess", plus the closest topics as buttons;
  - no match: says it doesn't know and gives the office's email and phone number.
- Runs fully in the browser: no server, no API key, and visitors' questions are not sent anywhere.
- Launcher button, suggested questions, typing and loading states, keyboard and screen-reader support, reduced motion, theming with CSS variables, full-screen layout on phones.

![It won't guess: out-of-scope questions get a refusal or a "not sure" with topics](shots/02-refuses-out-of-scope.png)

## How it's built

- **Chunking:** each `## Question` in the Markdown files is one entry. Long entries are split on paragraph breaks. The demo page renders its FAQ from the same files, so the page and the assistant can't disagree.
- **Embedding in the browser:** when the chat is first opened, transformers.js loads a small embedding model, `bge-small-en-v1.5` (quantised, about 34 MB, cached afterwards). Every entry is embedded whole and sentence by sentence, and scores as its best-matching piece.
- **Deciding:** cosine similarity between the question and each entry, then two thresholds (answer at 0.72, "not sure" at 0.62).
- **Calibrating:** `eval.html` runs the real pipeline on 31 questions the help pages answer and 24 they don't (weather, mortgages, "write me a poem about rent", prompt-injection attempts). With the shipped thresholds:
  - in scope: 19 answered, 12 "not sure" with the right topic offered, 0 pointing to a wrong section;
  - out of scope: 0 answered, 8 "not sure", 16 refused.
- **Widget:** plain JavaScript in a shadow root, so the host site's CSS can't break it, styled through `--yw-*` CSS variables. It renders the business's Markdown with an escaping renderer that only allows safe link schemes.
- **Backend hook (optional, not deployed):** `data-endpoint` lets a business add an LLM later to phrase answers. Retrieval and the refuse decision still happen in the browser, the server only ever gets the matched passages, the key stays on the server, and the source link stays under every answer. The README documents the request format.

Choices made along the way: a smaller model (`all-MiniLM-L6-v2`) was tried first. With it, no single threshold separated in-scope from out-of-scope questions; "Are bills included?" scored higher than "Can I have a cat?". Switching to `bge-small` gave clean top-1 matches. Even so, the two score ranges overlap, which is why there is a "not sure" band rather than one cut-off. A cross-encoder re-ranker was also tested; it didn't separate them well enough to justify a second download.

![Same widget, Yuki Works dark theme, set with CSS variables](shots/03-yuki-dark-theme.png)

## Stack

Plain HTML, CSS and JavaScript modules (no build step) · transformers.js 4 with `Xenova/bge-small-en-v1.5` · Node's built-in test runner (15 tests: chunking, retrieval, threshold decisions, safe Markdown rendering) · GitHub Pages.

Quality checks: no console errors; Lighthouse accessibility, best practices and SEO all 100 on the demo page, both on load and with the chat open in both themes; checked at 375 px wide.

![On a phone the chat opens full screen](shots/04-mobile.png)

## Honest limitations

- **The thresholds were tuned on the same 55 questions they are reported on.** The numbers above are a sanity check, not a benchmark. Another business's content needs its own question set run through `eval.html`.
- **About 12 of 31 answerable questions get "not sure" instead of an answer.** Short or indirect wording ("Can I have a cat?", "the boiler is broken") scores below the answer threshold. The right topic is offered as a button, but it is one extra tap. This is a deliberate trade for never answering the wrong question.
- **The first open downloads about 34 MB.** On a slow mobile connection that takes a while; later visits use the cache.
- **English only.** It quotes rather than writes, so it can't combine two passages into one answer without the optional backend.
- **Not used by a real business yet.** The demo content and the fictional agency were written for this showcase.
