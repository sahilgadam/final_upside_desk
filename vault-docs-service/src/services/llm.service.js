import { GoogleGenerativeAI } from '@google/generative-ai';

const SYSTEM_INSTRUCTION = `You are a document assistant. Answer questions using only
the document context provided. Be specific about which part of the document
your answer comes from. If the answer is not in the document, respond with
"I couldn't find that in the document." Use markdown formatting in your
responses — use headers, bullet points, and bold for key terms.`;

let modelInstance = null;

function ensureModel() {
  if (modelInstance) return modelInstance;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  modelInstance = genAI.getGenerativeModel({
    model: 'gemini-1.5-pro',
    systemInstruction: SYSTEM_INSTRUCTION,
  });
  return modelInstance;
}

/**
 * Validate and repair stored history so it satisfies Gemini's strict format:
 *   - roles must be exactly "user" or "model"
 *   - first turn must be "user"
 *   - roles must strictly alternate
 */
export function repairHistory(messages = []) {
  const cleaned = [];
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'model')) continue;
    const last = cleaned[cleaned.length - 1];
    if (last && last.role === m.role) {
      // collapse consecutive same-role messages
      last.parts[0].text += `\n${m.content}`;
      continue;
    }
    cleaned.push({ role: m.role, parts: [{ text: m.content || '' }] });
  }
  // Drop a leading model turn — Gemini requires the first turn to be user.
  while (cleaned.length && cleaned[0].role !== 'user') cleaned.shift();
  return cleaned;
}

export function buildContextBlock(topChunks) {
  return topChunks
    .map(
      (c, i) =>
        `--- CHUNK ${i + 1} (chunk #${c.index}, score ${c.score.toFixed(3)}) ---\n${c.text}`,
    )
    .join('\n\n');
}

export function buildPrompt(question, contextBlock) {
  return `DOCUMENT CONTEXT (the only knowledge you may use):\n\n${contextBlock}\n\nUSER QUESTION:\n${question}\n\nAnswer in markdown. If the answer is not present in the context, say "I couldn't find that in the document."`;
}

/**
 * Streams the model response. Calls onToken(textChunk) for each delta and
 * resolves when the stream completes. Throws on auth/quota errors.
 */
export async function streamAnswer({ question, topChunks, history }, onToken) {
  const model = ensureModel();
  const safeHistory = repairHistory(history);
  const chat = model.startChat({ history: safeHistory });
  const contextBlock = buildContextBlock(topChunks);
  const prompt = buildPrompt(question, contextBlock);

  const result = await chat.sendMessageStream(prompt);
  let full = '';
  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) {
      full += text;
      if (typeof onToken === 'function') onToken(text);
    }
  }
  return full;
}

export default { streamAnswer, repairHistory, buildPrompt, buildContextBlock };
