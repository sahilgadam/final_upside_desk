import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { connectMongo } from './config/db.js';
import documentsRouter from './routes/documents.js';
import chatRouter from './routes/chat.js';
import { warmEmbeddings } from './services/embeddings.service.js';
import { UPLOAD_BASE } from './middleware/upload.middleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 4000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/upside_desk';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  }),
);
app.use(bodyParser.json({ limit: '10mb' }));

app.get('/healthz', (_req, res) => res.json({ ok: true, service: 'vault-docs-service' }));

app.use('/api/docs', documentsRouter);
app.use('/api/chat', chatRouter);

// Static access for uploaded files (the dedicated /:id/file route is preferred,
// but this lets clients reach the raw asset via /uploads/<storedName>).
app.use('/uploads', express.static(UPLOAD_BASE));

// Generic error handler — keep payloads small.
app.use((err, _req, res, _next) => {
  console.error('[server] unhandled error:', err);
  res.status(500).json({ error: err?.message || 'Internal Server Error' });
});

async function start() {
  try {
    await connectMongo(MONGODB_URI);
  } catch (err) {
    console.warn(
      '[server] starting without a Mongo connection. Endpoints will fail until DB is reachable.',
      err.message,
    );
  }

  // Pre-warm the embedding model so the first user upload doesn't hang.
  warmEmbeddings()
    .then(() => console.log('[embeddings] all-MiniLM-L6-v2 warmed up'))
    .catch((e) => console.warn('[embeddings] warmup failed:', e.message));

  app.listen(PORT, () => {
    console.log(`[server] vault-docs-service listening on http://localhost:${PORT}`);
    console.log(`[server] uploads dir: ${UPLOAD_BASE}`);
    console.log(`[server] CORS origin: ${CORS_ORIGIN}`);
  });
}

start();

export default app;
