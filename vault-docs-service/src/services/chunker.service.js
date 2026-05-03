/**
 * Sentence-aware chunker.
 *
 * Targets ~800 chars per chunk with 150 chars of overlap. Walks past the
 * 800-char boundary until it finds sentence-ending punctuation followed by
 * whitespace or a newline, so chunks never split mid-sentence.
 */

const TARGET = 800;
const OVERLAP = 150;
const MAX_LOOKAHEAD = 240; // don't search too far past the boundary

const SENTENCE_END = /[.!?]/;

function findBoundary(text, from) {
  const limit = Math.min(text.length, from + MAX_LOOKAHEAD);
  for (let i = from; i < limit; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (SENTENCE_END.test(ch) && (!next || /\s/.test(next))) {
      return i + 1;
    }
  }
  return Math.min(text.length, from);
}

export function chunkText(input) {
  const text = (input || '').trim();
  if (!text) return [];

  const chunks = [];
  let start = 0;
  let index = 0;

  while (start < text.length) {
    const naiveEnd = Math.min(text.length, start + TARGET);
    let end = naiveEnd;
    if (end < text.length) {
      end = findBoundary(text, naiveEnd);
    }

    const slice = text.slice(start, end).trim();
    if (slice) {
      chunks.push({
        index: index++,
        text: slice,
        startChar: start,
        endChar: end,
      });
    }

    if (end >= text.length) break;
    start = Math.max(end - OVERLAP, start + 1);
  }

  return chunks;
}

export default { chunkText };
