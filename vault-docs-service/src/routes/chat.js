import express from 'express';
import Document from '../models/Document.js';
import Conversation from '../models/Conversation.js';
import { embedQuery } from '../services/embeddings.service.js';
import { searchTopK } from '../services/vectorStore.service.js';
import { streamAnswer } from '../services/llm.service.js';

const router = express.Router();

// === GET /api/chat/history/:documentId ===============================
router.get('/history/:documentId', async (req, res) => {
  try {
    const conv = await Conversation.findOne({ documentId: req.params.documentId });
    res.json({ messages: conv?.messages || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// === DELETE /api/chat/history/:documentId ============================
router.delete('/history/:documentId', async (req, res) => {
  try {
    await Conversation.deleteMany({ documentId: req.params.documentId });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// === POST /api/chat/query =============================================
router.post('/query', async (req, res) => {
  const { documentId, question } = req.body || {};
  if (!documentId || !question) {
    return res.status(400).json({ error: 'documentId and question are required.' });
  }

  let clientDisconnected = false;
  res.on('close', () => { clientDisconnected = true; });

  try {
    const doc = await Document.findById(documentId);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    if (doc.processingStatus !== 'ready') {
      return res.status(409).json({ error: `Document is ${doc.processingStatus}.` });
    }

    // SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const queryEmbedding = await embedQuery(question);
    const topChunks = searchTopK(queryEmbedding, doc.chunks, 5);

    // Send sources up front so the UI can render the footnote skeleton
    const sources = topChunks.map((c) => ({
      chunkIndex: c.index,
      relevanceScore: c.score,
      preview: c.text.slice(0, 220),
    }));
    res.write(`data: ${JSON.stringify({ sources })}\n\n`);

    // Load + repair history
    const conv = await Conversation.findOne({ documentId }) ||
      new Conversation({ documentId, messages: [] });
    const history = conv.messages.map((m) => ({ role: m.role, content: m.content }));

    let full = '';
    try {
      full = await streamAnswer(
        { question, topChunks, history },
        (token) => {
          if (clientDisconnected) return;
          res.write(`data: ${JSON.stringify({ token })}\n\n`);
        },
      );
    } catch (err) {
      console.error('[chat] gemini error:', err);
      const fallback =
        topChunks.length === 0
          ? "I couldn't find that in the document."
          : `_Gemini call failed: ${err.message}_`;
      if (!clientDisconnected) {
        res.write(`data: ${JSON.stringify({ token: fallback })}\n\n`);
      }
      full = fallback;
    }

    if (!clientDisconnected) {
      res.write('data: [DONE]\n\n');
      res.end();
    }

    // Persist conversation regardless of disconnect
    conv.messages.push({
      role: 'user',
      content: question,
      timestamp: new Date(),
    });
    conv.messages.push({
      role: 'model',
      content: full,
      sourcedChunks: sources,
      timestamp: new Date(),
    });
    await conv.save();

    // Bump query stats
    doc.queryCount = (doc.queryCount || 0) + 1;
    doc.lastQueried = new Date();
    await doc.save();
  } catch (e) {
    console.error('[chat] handler error:', e);
    if (!res.headersSent) {
      res.status(500).json({ error: e.message });
    } else if (!clientDisconnected) {
      res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
      res.end();
    }
  }
});

export default router;
