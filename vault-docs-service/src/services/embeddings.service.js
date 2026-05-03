/**
 * Local embedding pipeline backed by @xenova/transformers and the
 * all-MiniLM-L6-v2 model (384-dim). The same model is used for indexing and
 * for query-time embedding so vectors live in the same space.
 *
 * The pipeline is a singleton — first call downloads ~20MB and caches it.
 */

let pipelinePromise = null;

async function getEmbedder() {
  if (pipelinePromise) return pipelinePromise;
  pipelinePromise = (async () => {
    const { pipeline } = await import('@xenova/transformers');
    return pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  })();
  return pipelinePromise;
}

async function embedOne(text, embedder) {
  const out = await embedder(text, { pooling: 'mean', normalize: true });
  // Tensor → flat Float32 array → plain JS array (BSON-friendly).
  return Array.from(out.data);
}

export async function warmEmbeddings() {
  const embedder = await getEmbedder();
  await embedOne('warmup', embedder);
}

export async function embedQuery(text) {
  const embedder = await getEmbedder();
  return embedOne(text, embedder);
}

/**
 * Embed an array of chunks in batches of 10 with a small pause between
 * batches so the event loop isn't starved. Mutates and returns the input.
 */
export async function embedChunks(chunks, { batchSize = 10, pauseMs = 100 } = {}) {
  const embedder = await getEmbedder();
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    // sequential within a batch — the model is single-threaded WASM
    for (const c of batch) {
      c.embedding = await embedOne(c.text, embedder);
    }
    if (i + batchSize < chunks.length) {
      await new Promise((r) => setTimeout(r, pauseMs));
    }
  }
  return chunks;
}

export default { warmEmbeddings, embedQuery, embedChunks };
