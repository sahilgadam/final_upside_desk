import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import Document from '../models/Document.js';
import Conversation from '../models/Conversation.js';
import { uploadSingle } from '../middleware/upload.middleware.js';
import { runOcrPipeline } from '../services/ocr.service.js';
import { chunkText } from '../services/chunker.service.js';
import { embedChunks } from '../services/embeddings.service.js';

const router = express.Router();

// Strip raw embedding floats from any document we send to the client.
function stripEmbeddings(doc) {
  if (!doc) return doc;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  if (Array.isArray(obj.chunks)) {
    obj.chunks = obj.chunks.map(({ embedding, ...rest }) => rest);
  }
  return obj;
}

async function processDocument(documentId) {
  const doc = await Document.findById(documentId);
  if (!doc) return;

  try {
    doc.processingStatus = 'processing';
    await doc.save();

    // 1. Extract text (PDF parse, OCR, or plain read)
    const { text, confidence } = await runOcrPipeline(doc.filePath, doc.mimeType);
    if (!text || text.trim().length === 0) {
      throw new Error('No text could be extracted from this file.');
    }

    // 2. Chunk
    const rawChunks = chunkText(text);
    if (rawChunks.length === 0) {
      throw new Error('Chunking produced zero chunks.');
    }

    // 3. Embed (in batches with a small pause)
    const embedded = await embedChunks(rawChunks);

    // 4. Persist
    doc.extractedText = text;
    doc.ocrConfidence = confidence;
    doc.chunks = embedded;
    doc.chunkCount = embedded.length;
    doc.processingStatus = 'ready';
    doc.processingError = null;
    await doc.save();

    console.log(`[docs] processed "${doc.originalName}" (${embedded.length} chunks)`);
  } catch (err) {
    console.error('[docs] processing failed:', err);
    try {
      doc.processingStatus = 'error';
      doc.processingError = err.message || String(err);
      await doc.save();
    } catch {
      // ignore
    }
  }
}

// === POST /api/docs/upload ============================================
router.post('/upload', (req, res) => {
  uploadSingle(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file received.' });
    }

    try {
      const doc = await Document.create({
        originalName: req.file.originalname,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        filePath: path.resolve(req.file.path),
        processingStatus: 'pending',
      });

      // Fire-and-forget — the request returns immediately.
      processDocument(doc._id).catch((e) =>
        console.error('[docs] async pipeline error:', e),
      );

      res.status(202).json({
        documentId: doc._id,
        processingStatus: doc.processingStatus,
        message: 'Upload accepted. Processing in background.',
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
});

// === GET /api/docs ====================================================
router.get('/', async (_req, res) => {
  try {
    const docs = await Document.find(
      {},
      {
        extractedText: 0,
        'chunks.embedding': 0,
      },
    )
      .sort({ uploadedAt: -1 })
      .lean();
    res.json({ documents: docs });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// === GET /api/docs/:id ================================================
router.get('/:id', async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id, {
      'chunks.embedding': 0,
    });
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    res.json({ document: stripEmbeddings(doc) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// === GET /api/docs/:id/file ===========================================
router.get('/:id/file', async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${doc.originalName.replace(/"/g, '')}"`,
    );
    res.sendFile(doc.filePath);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// === DELETE /api/docs/:id =============================================
router.delete('/:id', async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    try {
      await fs.unlink(doc.filePath);
    } catch {
      // file might already be missing — keep going
    }

    await Conversation.deleteMany({ documentId: doc._id });
    await doc.deleteOne();

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
