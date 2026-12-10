// The in-browser embedding model, shared by the widget and eval.html. The model runs in a worker.
import { embeddingTexts } from './core.js';

export const MODEL = 'Xenova/bge-small-en-v1.5';
const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: '; // bge's retrieval instruction

/** Load the model (~34 MB, cached by the browser after the first visit) and embed every chunk. */
export async function buildIndex(chunks, onProgress) {
  const worker = new Worker(new URL('./embed-worker.js', import.meta.url), { type: 'module' });
  const pending = new Map();
  let seq = 0;
  worker.onmessage = ({ data }) => {
    if (data.progress) return onProgress?.(data.progress);
    const p = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) p?.reject(new Error(data.error));
    else p?.resolve(data.vecs);
  };
  worker.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || 'Embedding worker failed'));
    pending.clear();
  };
  const embed = (texts) =>
    new Promise((resolve, reject) => {
      pending.set(++seq, { resolve, reject });
      worker.postMessage({ id: seq, texts, model: MODEL });
    });

  try {
    const texts = chunks.map(embeddingTexts);
    const vecs = await embed(texts.flat());
    let i = 0;
    texts.forEach((t, j) => (chunks[j].vecs = vecs.slice(i, (i += t.length))));
  } catch (e) {
    worker.terminate();
    throw e;
  }
  return async (question) => (await embed([QUERY_PREFIX + question]))[0];
}
