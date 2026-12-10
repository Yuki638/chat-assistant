// Runs the embedding model off the main thread, so the page keeps animating while it works.
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

let extractor;

self.onmessage = async ({ data: { id, texts, model } }) => {
  try {
    extractor ??= pipeline('feature-extraction', model, {
      dtype: 'q8',
      progress_callback: ({ status, file, progress }) => self.postMessage({ progress: { status, file, progress } }),
    });
    const out = await (await extractor)(texts, { pooling: 'cls', normalize: true });
    self.postMessage({ id, vecs: out.tolist() });
  } catch (e) {
    extractor = null;
    self.postMessage({ id, error: String(e?.message ?? e) });
  }
};
