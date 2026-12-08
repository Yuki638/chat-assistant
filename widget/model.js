// The in-browser embedding model, shared by the widget and eval.html.
import { embeddingTexts } from './core.js';

const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
export const MODEL = 'Xenova/bge-small-en-v1.5';
const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: '; // bge's retrieval instruction

/** Load the model (~34 MB, cached by the browser after the first visit) and embed every chunk. */
export async function buildIndex(chunks, onProgress) {
  const { pipeline } = await import(TRANSFORMERS_URL);
  const extract = await pipeline('feature-extraction', MODEL, { dtype: 'q8', progress_callback: onProgress });
  const embed = async (texts) => (await extract(texts, { pooling: 'cls', normalize: true })).tolist();

  const texts = chunks.map(embeddingTexts);
  const vecs = await embed(texts.flat());
  let i = 0;
  texts.forEach((t, j) => (chunks[j].vecs = vecs.slice(i, (i += t.length))));

  return async (question) => (await embed([QUERY_PREFIX + question]))[0];
}
