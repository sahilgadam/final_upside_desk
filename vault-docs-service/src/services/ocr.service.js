/**
 * Thin facade around the textExtractor utility so callers can keep the
 * service-shaped API even though the heavy lifting lives in utils/.
 */
import { extractText } from '../utils/textExtractor.js';

export async function runOcrPipeline(filePath, mimeType) {
  return extractText(filePath, mimeType);
}

export default { runOcrPipeline };
