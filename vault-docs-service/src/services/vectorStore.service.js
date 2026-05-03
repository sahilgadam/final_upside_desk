/**
 * In-memory cosine-similarity search.
 *
 * No external vector database — embeddings are stored alongside chunks on the
 * Document record and scored at query time. For this dataset size (a few
 * thousand chunks at most) that's plenty.
 */

export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Score every chunk and return the top K with their similarity scores.
 * Chunks are returned as plain objects with { index, text, startChar, endChar, score }.
 */
export function searchTopK(queryEmbedding, chunks, k = 5) {
  if (!queryEmbedding || !chunks?.length) return [];
  const scored = chunks.map((c) => ({
    index: c.index,
    text: c.text,
    startChar: c.startChar,
    endChar: c.endChar,
    score: cosineSimilarity(queryEmbedding, c.embedding),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

export default { cosineSimilarity, searchTopK };
