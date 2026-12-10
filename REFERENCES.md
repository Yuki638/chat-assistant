# References

Studied before redesigning the demo. Ideas taken, never layouts or assets.

## The sibling showcases

**Tidemark**, **Aubrelle** and **Umbrafell** are all dark, cinematic and led by one 3D object (a pot, a movement, the sky). This demo goes the other way on purpose. It is light, printed and typographic, and the "object" is a page of text. What carries over is their discipline: one signature moment, a real brand around a fictional business, and labels that say plainly what is made up.

## 1. NotebookLM's citations (Google)

Answers carry numbered citation chips. Clicking one opens the source beside the answer, scrolled to the cited passage, with that passage highlighted.

- **Take:** the core mechanic. The answer and its source sit side by side, and the jump to the exact passage happens on its own rather than being a link you might not click.

## 2. Hypothesis web annotation (hypothes.is)

Highlights are anchored to the live text of a page, and the note sits in the margin next to the highlighted line.

- **Take:** the margin note. When the desk quotes a passage, a note appears in the handbook's margin saying it was quoted, and how close the match was.

## 3. Tufte CSS sidenotes (edwardtufte.github.io/tufte-css)

Notes sit in a wide right margin beside the line they refer to, set smaller, so the reading column stays clean.

- **Take:** a reading column of about 62 characters, with match scores and notes as sidenotes, not pop-ups.

## 4. The highlighter pen itself

A fluorescent yellow ink, see-through over black type, laid down left to right in one stroke, with slightly uneven ends.

- **Take:** the highlight is translucent yellow (multiply blend) with ragged ends, drawn in reading order, one sentence after another. It is the brand's accent colour, not a UI colour.

## 5. Stripe Press (press.stripe.com)

Books presented with real typographic care: generous margins, running heads, small caps, numbered parts.

- **Take:** the help pages become a printed tenant handbook, with section numbers (1.1, 1.2…), running heads, a serif text face, a mono for figures, and a characterful grotesque for display.

## 6. The Pudding (pudding.cool)

Visual essays that plot every data point and annotate thresholds directly on the chart instead of explaining them in a legend.

- **Take:** the calibration chart. All 55 eval questions are plotted by score as dots, with the two thresholds drawn as lines on the chart, and a plain note that they were tuned on the same questions.

## What the demo does with all this

- **Brand:** Larkspur Lane, a fictional letting agency. Larkspur-blue ink, highlighter yellow, warm handbook paper. The mark is a larkspur spike drawn as stacked florets.
- **Signature moment:** ask the front desk something. Every section in the contents rail gets a live score bar, with the answer and "not sure" thresholds drawn on it. If one section clears the bar, the handbook scrolls to it and a highlighter runs across the exact passage the desk is quoting, sentence by sentence, with a margin note. If nothing clears it, the scan visibly comes back empty and the desk says so.
- **Type:** Bricolage Grotesque (display), Source Serif 4 (the handbook), IBM Plex Mono (scores and labels). All are open-source fonts, self-hosted.
- **Phone:** the handbook is the page, and the desk is a bottom sheet that rests as an input bar. An answer opens a "Show me in the handbook" step: the sheet lowers, the page scrolls, and the highlighter runs.
