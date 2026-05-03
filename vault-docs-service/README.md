# vault-docs-service

Document vault microservice for UPSIDE DESK. Handles file uploads, OCR / text
extraction, embedding generation, vector search, and Gemini-powered RAG chat.

This service is **independent** of `vault-backend/`. The two services do not
talk to each other — both are reached directly by the React frontend.

## Quick start

```bash
cd vault-docs-service
cp .env.example .env       # then fill in MONGODB_URI and GEMINI_API_KEY
npm install
npm run dev                # node --watch on port 4000
```

The first run downloads the `all-MiniLM-L6-v2` embedding model (~20MB) and
caches it on disk. The server pre-warms it on startup so the first user
upload doesn't appear to hang.

## Environment

| Variable          | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `PORT`            | HTTP port (default 4000)                             |
| `MONGODB_URI`     | Mongoose connection string                           |
| `CORS_ORIGIN`     | Comma-separated list of allowed origins              |
| `GEMINI_API_KEY`  | Google Generative AI API key (gemini-1.5-pro)        |
| `DOCS_UPLOAD_DIR` | Directory for stored uploads (default `./uploads`)   |

There is **no `ANTHROPIC_API_KEY`** in this project. All LLM calls use Gemini.

## API surface

- `POST   /api/docs/upload`         — multipart `file`, returns `202` + `documentId`
- `GET    /api/docs`                — list metadata
- `GET    /api/docs/:id`            — full metadata + extracted text (no embeddings)
- `GET    /api/docs/:id/file`       — stream the raw file
- `DELETE /api/docs/:id`            — delete file + record + conversations
- `GET    /api/chat/history/:id`    — load conversation
- `DELETE /api/chat/history/:id`    — wipe conversation
- `POST   /api/chat/query`          — SSE stream of answer tokens + sources

## Pipeline

```
upload  →  202 returned immediately
        ↓  (async)
   text extraction (pdf-parse | tesseract | utf8)
        ↓
   sentence-aware chunking (800 chars / 150 overlap)
        ↓
   embed each chunk (Xenova/all-MiniLM-L6-v2, batches of 10)
        ↓
   save to Mongo, status = ready
```

Query time:

```
question → embed → cosine vs every chunk → top 5
                                            ↓
        Gemini chat (history + system instruction + RAG context)
                                            ↓
                  SSE stream → client + persisted to MongoDB
```

## Notes

- Gemini system instruction lives in `services/llm.service.js` and is passed
  via `systemInstruction` on `getGenerativeModel()` — never inserted into the
  history array.
- Conversation history is repaired before being passed to `startChat()` —
  consecutive same-role turns are merged and any leading model turn is
  dropped, so Gemini's strict alternating-role rule is satisfied.
- The streaming handler watches `res.on('close', ...)` and stops consuming
  Gemini quota the moment the client disconnects.
