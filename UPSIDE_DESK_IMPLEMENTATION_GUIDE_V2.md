# UPSIDE DESK — Full Extension Implementation Guide (v2)
> Hand this file to your AI coding agent. It is a complete blueprint for extending the Morse Code Digital Vault with a refined lock-based frontend, document vault, OCR pipeline, and RAG-based document chat system powered by the Gemini API.

---

## SECTION 0 — MANDATORY REPO UNDERSTANDING

Before touching any file, you must understand the existing system completely.

### How the existing vault works

The ESP32 reads Morse code via capacitive touch sensors. It pushes the result — either `"ACCESS GRANTED"` or `"ACCESS DENIED"` — to Blynk Cloud on virtual pin V0. The Node.js backend in `vault-backend/server.js` exposes four API endpoints that poll Blynk or receive webhooks from it. The React frontend in `vault-dashboard/src/App.jsx` polls `/api/status` every 1.5 seconds and watches for `v0 === "ACCESS GRANTED"`. When that condition is true, it triggers the `IrisTransition` component, which upon completion sets `isUnlocked` state to `true`. That single boolean is the gate to everything in the unlocked dashboard.

### What you must never modify

- Every file inside `vault-backend/` is frozen. Do not touch it.
- The Blynk communication logic is frozen.
- The existing `IrisTransition.jsx`, `useVaultLogs.js`, and `useGlitchEffect.jsx` must remain intact and unmodified.
- The `vercel.json` rewrite rules for the existing backend must not be removed — only appended to.

### The single integration point you are allowed to use

In `vault-dashboard/src/App.jsx`, the `isUnlocked` state variable becomes `true` after `IrisTransition` completes. Your entire new UI system — the 3D lock, the document vault, the chat system — must activate when and only when `isUnlocked === true`. Do not create a second unlock mechanism. Hook into the existing one.

---

## SECTION 1 — HIGH-LEVEL ARCHITECTURE OVERVIEW

You are building three independent layers that connect at one seam.

**Layer 1: Refined Lock Frontend** — A focused visual overhaul of the lock screen and dashboard using Three.js, React Three Fiber, Anime.js, Howler.js, and Framer Motion. The lock screen centers a single 3D combination lock dial. There is no vault door, no swinging panel. The unlock animation is mechanical and precise: dial rotation → snap → shackle opens → "Access Granted" text fade-in. The dashboard is a purposeful, information-dense layout that surfaces what matters immediately.

**Layer 2: Document Vault Service** — A brand new Node.js/Express microservice running on a separate port (default 4000), completely independent of the existing backend. It owns MongoDB via Mongoose, handles file uploads with Multer, and exposes its own REST API. The existing backend never calls it and it never calls the existing backend.

**Layer 3: Document Intelligence Pipeline** — OCR using Tesseract.js for images and pdf-parse for PDFs, text chunking, embedding generation, in-memory cosine similarity vector search, and answer generation via the Google Gemini API with streaming. All of this lives inside the document vault service.

---

## SECTION 2 — NEW PROJECT STRUCTURE

The final directory layout must look like this. Do not move or rename any existing files — only add new ones.

```
upside-desk/
│
├── vault-backend/                  ← FROZEN. Zero changes.
│
├── vault-dashboard/                ← Frontend: extend, do not rewrite
│   ├── src/
│   │   ├── App.jsx                 ← Modify only to inject new components at the isUnlocked gate
│   │   ├── IrisTransition.jsx      ← Do not touch
│   │   ├── hooks/
│   │   │   ├── useVaultLogs.js     ← Do not touch
│   │   │   ├── useGlitchEffect.jsx ← Do not touch
│   │   │   └── useDocumentVault.js ← NEW
│   │   ├── store/
│   │   │   └── vaultStore.js       ← NEW: Zustand global state
│   │   ├── components/
│   │   │   ├── lock/
│   │   │   │   ├── LockScene.jsx           ← NEW: R3F canvas wrapper
│   │   │   │   ├── LockDial.jsx            ← NEW: rotating combination dial mesh
│   │   │   │   ├── LockBody.jsx            ← NEW: static padlock body mesh
│   │   │   │   ├── AccessGranted.jsx       ← NEW: post-unlock overlay
│   │   │   │   └── LockAudio.js            ← NEW: Howler.js singleton
│   │   │   ├── dashboard/
│   │   │   │   ├── StatusStrip.jsx         ← NEW: compact top-bar status row
│   │   │   │   ├── TalkToDocuments.jsx     ← NEW: primary hero action panel
│   │   │   │   ├── QuickActions.jsx        ← NEW: horizontal action shortcut row
│   │   │   │   ├── RecentActivity.jsx      ← NEW: compact scrollable event log
│   │   │   │   └── DocumentInsights.jsx    ← NEW: summary of last opened document
│   │   │   ├── documents/
│   │   │   │   ├── DocumentVault.jsx       ← NEW
│   │   │   │   ├── DocumentUploader.jsx    ← NEW
│   │   │   │   ├── DocumentList.jsx        ← NEW
│   │   │   │   ├── DocumentViewer.jsx      ← NEW
│   │   │   │   └── DocumentChat.jsx        ← NEW
│   │   │   └── ui/
│   │   │       ├── GlassCard.jsx           ← NEW
│   │   │       ├── TypewriterText.jsx      ← NEW
│   │   │       └── ScanlineOverlay.jsx     ← NEW
│   │   ├── shaders/
│   │   │   ├── metalVert.glsl              ← NEW
│   │   │   └── metalFrag.glsl              ← NEW
│   │   └── assets/
│   │       ├── sounds/                     ← NEW: 3 audio files (see Section 6)
│   │       └── textures/                   ← NEW: 2 metal texture maps
│   └── package.json                        ← Extend with new deps
│
├── vault-docs-service/             ← NEW parallel microservice
│   ├── src/
│   │   ├── server.js
│   │   ├── config/db.js
│   │   ├── models/
│   │   │   ├── Document.js
│   │   │   └── Conversation.js
│   │   ├── routes/
│   │   │   ├── documents.js
│   │   │   └── chat.js
│   │   ├── services/
│   │   │   ├── ocr.service.js
│   │   │   ├── chunker.service.js
│   │   │   ├── embeddings.service.js
│   │   │   ├── vectorStore.service.js
│   │   │   └── llm.service.js
│   │   ├── middleware/
│   │   │   └── upload.middleware.js
│   │   └── utils/
│   │       └── textExtractor.js
│   ├── uploads/
│   ├── .env.example
│   └── package.json
│
└── vercel.json                     ← Append new service routes, keep existing
```

---

## SECTION 3 — NEW FRONTEND DEPENDENCIES

Add these to `vault-dashboard/package.json` under `dependencies`. Keep all existing dependencies untouched.

- `three` — 3D rendering engine
- `@react-three/fiber` — React renderer for Three.js
- `@react-three/drei` — helpers for R3F (environment maps, orbit controls, text, etc.)
- `animejs` — precise keyframe animation timeline engine for non-Three.js UI
- `howler` — cross-browser audio engine for sound synchronization
- `framer-motion` — UI transitions, dashboard panel animations, layout animations
- `react-dropzone` — drag-and-drop file upload
- `react-pdf` — PDF rendering in browser
- `axios` — HTTP client for document service calls only (keep fetch for existing vault-backend calls)
- `react-markdown` — render LLM markdown responses
- `remark-gfm` — GitHub-flavored markdown plugin for react-markdown
- `zustand` — lightweight global state for vault unlock state and document state
- `clsx` — conditional className utility
- `leva` — debug controls for Three.js scene during development only (exclude from production build)

Do NOT install `@anthropic-ai/sdk` in the frontend or anywhere in this project.

---

## SECTION 4 — VAULT DOCS SERVICE DEPENDENCIES

Create `vault-docs-service/package.json` with these production dependencies:

- `express` — HTTP server
- `cors` — allow requests from the frontend origin
- `dotenv` — environment variable loading
- `mongoose` — MongoDB ODM
- `multer` — multipart file upload handling
- `pdf-parse` — extract text directly from PDF buffers
- `tesseract.js` — OCR for images and scanned documents
- `sharp` — image preprocessing before OCR (resize, greyscale, contrast)
- `@xenova/transformers` — local embedding model (all-MiniLM-L6-v2, 384-dim, runs entirely locally, no API key, ~20MB download on first use)
- `@google/generative-ai` — official Google Gemini SDK for chat completions and streaming
- `body-parser` — JSON body parsing
- `uuid` — generate unique filenames on upload

Do NOT install `@anthropic-ai/sdk` anywhere in this project. All LLM calls go through the Gemini SDK.

---

## SECTION 5 — LOCK SCREEN (Three.js)

### Design philosophy

The lock screen must be minimal and precise. It is not a cinematic experience — it is a functional interface that communicates security status clearly. There is no vault door, no swinging panel, no theatrical reveal. The entire lock screen centers on a single 3D combination padlock. The only element that animates in idle state is the dial. Keep it grounded, mechanical, and real.

### Scene composition

**Background**: Deep dark environment using R3F `<Environment>` preset `"night"`. Add a very subtle depth fog (`<fog attach="fog" args={["#07080c", 8, 20]} />`) so the lock reads as occupying a space, not floating in a void.

**Lock body mesh** (`LockBody.jsx`): A static padlock housing built from a squat `CylinderGeometry` (radiusTop and radiusBottom equal, height roughly 60% of the radius). Above it, a shackle arc built from a `TorusGeometry` segment. Apply `MeshStandardMaterial` with metalness `0.85`, roughness `0.25`, color `#1c2028` (cold dark charcoal). Apply a metal normal map texture to the housing face. This mesh never moves in idle state.

**Lock dial** (`LockDial.jsx`): A flat `CylinderGeometry` disc (thin height, approximately 80% of body width) mounted flush on the front face of the lock body, protruding very slightly (0.02 units). Apply the same metal material with roughness `0.4` and color `#2a2f3a` to distinguish it from the body. Thin radial notch marks etched into the disc edge using a line geometry ring. This is the only element that rotates in idle state.

**Notch ring**: A `TorusGeometry` ring fitting precisely around the dial edge. Static. Color `#14171e`. Creates a visible separation between the dial and the body, making the rotation readable.

**Lighting setup**:
- One `PointLight` at position `[-3, 4, 3]`, intensity `1.4`, color `#d0d8e8` (cool white). `castShadow: true`.
- One `AmbientLight` at intensity `0.07` — barely there, prevents absolute black.
- One `SpotLight` aimed at the dial face from `[0, 0, 5]`, intensity `0.5`, angle `0.2` radians. Creates a precise specular highlight on the dial that makes rotation visible.

**Camera**: Fixed perspective camera at `[0, 0, 6]` looking at `[0, 0, 0]`. No orbit controls in production. A subtle downward offset of `position.y = -0.3` makes the lock feel present and grounded.

**Particle field**: A `<Points>` mesh behind the lock with approximately 1500 small points drifting slowly. Color `#2a3a4a` — very dim, barely visible. They occupy scene depth without drawing attention. Do not place particles in front of the lock.

### Metal shader

Write a custom GLSL vertex and fragment shader for the lock body material stored in `src/shaders/metalVert.glsl` and `src/shaders/metalFrag.glsl`. The fragment shader must:
- Sample a normal map and roughness texture
- Implement Fresnel rim lighting so edges catch light slightly — use a `pow(1.0 - dot(viewDir, normal), 3.0)` term
- Add a subtle procedural scratched-metal noise pattern to break up the surface uniformity
- Output a color that reads as cold brushed steel under dim light — avoid any warm tones

Inject the custom GLSL into `MeshStandardMaterial` via `onBeforeCompile`. Do not write a fully custom shader from scratch — extend the standard material so PBR lighting still applies correctly.

### Idle animation (locked state)

While waiting for authentication:
- The dial rotates continuously on its local Z axis at `0.003` radians per frame (driven by `useFrame`)
- A subtle camera breathing animation oscillates Z position between `6.0` and `6.05` over a 5-second sine cycle — barely perceptible
- Particles drift with slow noise-based displacement (maximum velocity `0.0005` units per frame per axis)
- A faint scanline overlay (HTML div, not WebGL, z-index 1, pointer-events none) sits on top of the canvas at `0.25` opacity

### Access denied animation

When `status === "ACCESS DENIED"` fires:
- Dial stops its idle rotation immediately
- The dial shakes: translate X by ±0.08 units four times rapidly over 400ms using an Anime.js timeline targeting the dial mesh `position` ref — easing `easeInOutSine`
- A red `PointLight` at `[0, 0, 3]` flashes: intensity `2.0` for 80ms, off for 80ms, repeated three times
- The existing `useGlitchEffect` hook fires simultaneously — do not remove or bypass it
- `playDenied()` fires from `LockAudio.js` at the start of the sequence
- After the sequence ends, the dial resumes its idle rotation

### Access granted animation — THE CRITICAL SEQUENCE

This animation must feel mechanically satisfying without being theatrical. The sequence chains into the existing `IrisTransition` — this animation fully completes first, then `IrisTransition` fires, then `isUnlocked` becomes true. Do not change this order.

**Timing choreography using an Anime.js timeline targeting Three.js mesh refs:**

- 0ms — `playTick()` fires. Dial begins a deliberate clockwise rotation of 270° (1.5π radians) over 800ms using `easeInOutCubic`. This represents the combination spinning to the correct number.
- 800ms — Dial snaps to a precise stop. A second `playTick()` fires immediately — represents code accepted. The SpotLight intensity bumps from `0.5` to `1.2` and fades back to `0.5` over 300ms.
- 900ms — `playUnlock()` fires: a clean metallic click with a subtle release hiss.
- 1000ms — The shackle arc translates upward on Y by `0.4` units over 500ms using spring easing (fast start, slight overshoot at 1.05×, settle back). The shackle is now visibly open.
- 1100ms — `AccessGranted.jsx` overlay fades in: the text "ACCESS GRANTED" in Outfit font, weight 700, letter-spacing 0.15em, color `#a8c4b8`, centered on screen, opacity 0 → 1 over 400ms via Framer Motion.
- 1400ms — The Three.js canvas fades opacity from 1 → 0 over 400ms. `IrisTransition` fires simultaneously.
- 1800ms — `IrisTransition` completes. `isUnlocked` becomes `true`. Dashboard fades in.

Use Anime.js timeline callbacks to directly mutate Three.js object `position` and `rotation` values via refs. Do not use R3F's `useFrame` to drive this sequence — Anime.js owns the keyframes.

---

## SECTION 6 — AUDIO ENGINE

Create `LockAudio.js` as a singleton audio manager using Howler.js. Place sounds in `vault-dashboard/src/assets/sounds/`. Source from freesound.org or similar royalty-free libraries.

### Required sound files (3 total)

- **lock_tick.mp3** — A short, sharp metallic click. ~150ms. Like a single tumbler notch engaging. Used twice in the grant sequence. Clean and dry — no reverb.
- **lock_unlock.mp3** — A clean mechanical click followed by a brief pressurized hiss. ~700ms. Feels like a satisfying release. Moderate volume.
- **lock_denied.mp3** — A tight metallic clank with a low buzzer undertone. ~500ms. Clearly signals failure without being jarring.

The fourth ambient sound from the original spec is removed. It adds unnecessary noise to a calm interface.

### Audio manager responsibilities

- Preload all three sounds on component mount
- Expose `playTick()`, `playUnlock()`, `playDenied()` methods
- Gate all initialization on the first user gesture — listen for `mousedown` or `keydown` on the window, then call `Howler.ctx.resume()` before any sound can play
- Do not play any sound before the user has interacted with the page

---

## SECTION 7 — ZUSTAND GLOBAL STATE

Create `vault-dashboard/src/store/vaultStore.js`.

This store must hold:
- `isUnlocked: boolean` — mirrors App.jsx state; synced via useEffect; child components read this without prop drilling
- `selectedDocumentId: string | null` — which document is currently open in the viewer
- `chatHistory: array` — current conversation messages for the open document
- `documents: array` — list of uploaded documents fetched from the doc service
- `isUploading: boolean`
- `isChatLoading: boolean`
- `docServiceUrl: string` — read from `VITE_DOCS_SERVICE_URL` env variable

Actions needed: `setUnlocked`, `selectDocument`, `clearSelection`, `setDocuments`, `addChatMessage`, `setUploading`, `setChatLoading`

---

## SECTION 8 — DOCUMENT VAULT SERVICE SPECIFICATION

### Server setup

Express app on `process.env.PORT || 4000`. CORS configured to accept requests from the frontend origin via env variable. Connect to MongoDB on startup. Mount `/api/docs` and `/api/chat` routers. Serve the uploads directory statically at `/uploads` for direct file access.

### Environment variables (`.env.example`)

```
PORT=4000
MONGODB_URI=mongodb://localhost:27017/upside_desk
CORS_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key_here
DOCS_UPLOAD_DIR=./uploads
```

There is no `ANTHROPIC_API_KEY` anywhere in this project. All LLM calls use `GEMINI_API_KEY`.

### MongoDB Document Schema fields

- `originalName` — filename as uploaded
- `storedName` — UUID-based name used on disk
- `mimeType` — detected MIME type
- `sizeBytes` — file size in bytes
- `filePath` — absolute path on server filesystem
- `extractedText` — full plain text after OCR or extraction
- `ocrConfidence` — average Tesseract confidence score (0–100); 0 if native PDF text was used
- `chunks` — array of objects each containing: `index`, `text`, `embedding` (float array), `startChar`, `endChar`
- `chunkCount` — integer count of chunks
- `processingStatus` — enum: `pending | processing | ready | error`
- `processingError` — error message if processing failed
- `uploadedAt`, `lastQueried`, `queryCount`

### MongoDB Conversation Schema fields

- `documentId` — reference to Document
- `messages` — array of `{ role: 'user' | 'model', content, sourcedChunks: [{ chunkIndex, relevanceScore, preview }], timestamp }`

Note: Gemini uses `"model"` as the assistant role identifier, not `"assistant"`. Use `"model"` everywhere conversation history is stored and passed to the Gemini SDK.

### Document routes (`/api/docs`)

**POST /api/docs/upload**
Accept `multipart/form-data` with field name `file`. Validate type and size via Multer. Create a Document record with status `pending`. Return the document ID immediately as 202 Accepted. Fire off the processing pipeline asynchronously — do not await it in the request handler.

**GET /api/docs**
Return all documents sorted by `uploadedAt` descending. Return only metadata fields. Do not include `extractedText` or `chunks.embedding` arrays in this response.

**GET /api/docs/:id**
Return full document metadata including `extractedText` but still exclude raw embedding arrays. Return `processingStatus` so the frontend can poll until `ready`.

**DELETE /api/docs/:id**
Delete the file from disk. Delete the Document record and all Conversation records for that document.

**GET /api/docs/:id/file**
Stream the raw file back to the client for display in the viewer.

### Async processing pipeline (triggered after upload)

This runs after the upload request has already returned. Set document status to `processing` and run these steps in order.

**Step 1 — Text Extraction** (`utils/textExtractor.js`)

For PDFs: Use `pdf-parse`. Pass the file buffer. Extract the `.text` property. If extracted text is under 200 characters (likely a scanned PDF), fall through to image OCR.

For images (JPEG, PNG, WEBP, TIFF): Preprocess with `sharp` — convert to greyscale, increase contrast by 1.5×, convert to PNG, ensure the smaller dimension is at least 1000px. Pass to `Tesseract.js`'s `recognize()` with language `eng`. Extract `.text` and store `.confidence`.

For text/markdown files: Read the file buffer as UTF-8.

After extraction, normalize whitespace: collapse more than two consecutive newlines to two, trim each line, remove null bytes.

**Step 2 — Chunking** (`services/chunker.service.js`)

Split extracted text into overlapping chunks:
- Target chunk size: 800 characters
- Overlap between consecutive chunks: 150 characters
- Do not split mid-sentence: walk forward past the 800-char boundary until finding sentence-ending punctuation followed by a space or newline
- Store `startChar` and `endChar` indices relative to the full `extractedText` string
- Return array of `{ index, text, startChar, endChar }` objects

**Step 3 — Embedding Generation** (`services/embeddings.service.js`)

Use `@xenova/transformers` with the `all-MiniLM-L6-v2` model (384-dimensional, runs entirely locally). This model must be used for both indexing and querying — never mix models between operations. Generate one embedding per chunk. Batch 10 chunks at a time with a 100ms pause between batches to avoid blocking the event loop.

**Step 4 — Save to MongoDB**

Once all chunks are embedded, update the Document record: set `chunks`, `chunkCount`, `extractedText`, `ocrConfidence`, and `processingStatus` to `ready`. If any step throws, catch it, set `processingStatus` to `error`, set `processingError` to the message, and log to console.

### Chat routes (`/api/chat`)

**POST /api/chat/query**

Request body: `{ documentId, question, conversationId (optional) }`

The RAG query flow:
1. Load the document from MongoDB including all chunks and their embeddings
2. Generate an embedding for the user's question using `all-MiniLM-L6-v2`
3. Compute cosine similarity between the question embedding and every chunk embedding
4. Select the top 5 chunks by similarity score
5. Build a context string by joining the top 5 chunk texts with clear separators
6. Call the Gemini API with the context and question using streaming
7. Stream the response back to the frontend via Server-Sent Events
8. Save the user message and model response to the Conversation record in MongoDB

**Gemini API call setup in `llm.service.js`:**

```js
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// System instruction is passed once at model initialization
const model = genAI.getGenerativeModel({
  model: "gemini-1.5-pro",
  systemInstruction: `You are a document assistant. Answer questions using only
    the document context provided. Be specific about which part of the document
    your answer comes from. If the answer is not in the document, respond with
    "I couldn't find that in the document." Use markdown formatting in your
    responses — use headers, bullet points, and bold for key terms.`,
});
```

**Streaming pattern using Gemini SDK:**

```js
const chat = model.startChat({
  history: previousMessages,
  // previousMessages format: [{ role: "user", parts: [{ text: "..." }] }, { role: "model", parts: [{ text: "..." }] }]
});

const result = await chat.sendMessageStream(questionWithContext);

res.setHeader("Content-Type", "text/event-stream");
res.setHeader("Cache-Control", "no-cache");
res.setHeader("Connection", "keep-alive");

let clientDisconnected = false;
res.on("close", () => { clientDisconnected = true; });

for await (const chunk of result.stream) {
  if (clientDisconnected) break;
  const text = chunk.text();
  if (text) {
    res.write(`data: ${JSON.stringify({ token: text })}\n\n`);
  }
}

if (!clientDisconnected) {
  res.write("data: [DONE]\n\n");
  res.end();
}
```

The system instruction is passed via `systemInstruction` in `getGenerativeModel()`, not inside the chat history array. This is the correct pattern for the Gemini SDK — do not insert a `system` role message into the history array.

**GET /api/chat/history/:documentId**
Return the full conversation history for a document, sorted oldest first.

**DELETE /api/chat/history/:documentId**
Clear all conversation messages for a document.

### Vector store service (`services/vectorStore.service.js`)

Implement cosine similarity search entirely in memory. No external vector database is needed.

The cosine similarity function takes two float arrays and returns a value between -1 and 1. Formula: dot product of the two vectors divided by the product of their L2 magnitudes.

The search function takes the query embedding and the document's chunk array, computes similarity for each chunk, sorts descending by score, and returns the top K results (K=5 by default) with their scores attached.

---

## SECTION 9 — DASHBOARD REDESIGN

### Core principle

The dashboard exists to help the user act quickly, not to display data for its own sake. Every component must earn its place by answering: "Does this help the user make a decision or take an action?" If the answer is no, the component does not belong.

The existing `Dashboard` component is preserved but its data is reorganized into the new layout below. Do not remove existing functionality — reorganize and reduce its visual footprint.

### Layout structure

The unlocked view is a single-page layout divided into four horizontal zones. No tabs, no modals for primary navigation. Everything visible at a glance.

```
┌──────────────────────────────────────────────────────────┐
│  ZONE 1 — STATUS STRIP (fixed height ~48px)              │
├──────────────────────────────────────────────────────────┤
│  ZONE 2 — PRIMARY ACTIONS (Talk to Docs + Quick Actions) │
│  (most important zone, ~200px)                           │
├─────────────────────────┬────────────────────────────────┤
│  ZONE 3 LEFT            │  ZONE 3 RIGHT                  │
│  Document Insights      │  Recent Activity               │
│  (~280px)               │  (~280px)                      │
├─────────────────────────┴────────────────────────────────┤
│  ZONE 4 — DOCUMENT VAULT (full width, expands as needed) │
└──────────────────────────────────────────────────────────┘
```

### Zone 1 — Status Strip (`StatusStrip.jsx`)

A single horizontal bar, 48px tall, full width. No card border, no background elevation — flush at the top of the unlocked view with a very subtle bottom border (`1px solid var(--vd-border-dim)`).

Contents (left to right, all inline):
- A small filled circle indicator: green `#6ee7b7` when vault is online and connected, amber `#fbbf24` if polling is slow, red `#f87171` if disconnected. Animated with a 2-second pulse only when green — no pulse on other states.
- The text "VAULT ONLINE" or appropriate status in `font-size: 11px`, weight 500, letter-spacing 0.08em, color `var(--vd-text-muted)`.
- A thin vertical divider.
- Active sensor count: "3 SENSORS ACTIVE" — same small text style.
- A thin vertical divider.
- Session start time: "SESSION STARTED 14:32" — same small text style.
- Far right: a "Lock Vault" text button — no fill, no border, color `var(--vd-text-muted)` default, `var(--vd-red)` on hover. Calls the existing lock mechanism.

This strip entirely replaces the large "Access Granted" card from the original dashboard. All the same information is present but compressed to one line.

### Zone 2 — Primary Actions

Split into two parts side by side.

**Left: Talk to Documents panel** (`TalkToDocuments.jsx`, ~60% of Zone 2 width)

This is the most important component on the page. It should be the first thing the user's eye reaches. Visual design:
- Glass card with a slightly more visible left accent bar: 3px wide, full card height, color `var(--vd-green-soft)`
- Border: `1px solid rgba(110, 231, 183, 0.18)` — distinct from standard glass cards but not glowing
- Header label: "TALK TO YOUR DOCUMENTS" — Outfit, weight 600, size 12px, letter-spacing 0.1em, color `var(--vd-text-muted)`
- A single-line text input, full-width, placeholder "Ask a question about any document…" — connects directly to `DocumentChat`. When the user types and presses Enter, it opens the document vault, selects the most recently opened document, and pre-fills the chat input. If no document is open, it opens the document list instead.
- Below the input: three starter question pills — "Summarize the latest file", "What are the key figures?", "List all defined terms". Clicking a pill populates the input.
- If no documents are uploaded yet: replace the input with a single line — "Upload a document below to start." — and a small "Upload Now" link scrolling to Zone 4.

**Right: Quick Actions panel** (`QuickActions.jsx`, ~40% of Zone 2 width)

Four action buttons in a 2×2 grid. Each button is a compact glass card with a small icon and a short label. No decorative elements, no descriptions.

- **Upload Document** — scrolls to Zone 4 and focuses the dropzone
- **View All Documents** — scrolls to the document list in Zone 4
- **Sensor Status** — expands an inline dropdown showing current active sensor readings (replaces the large Active Sensors card)
- **Activity Log** — expands the Recent Activity panel in Zone 3 temporarily to full-width

Button hover: `translateY(-2px)`, border brightens, 150ms transition. No other animation.

### Zone 3 — Secondary Information (two columns)

**Left: Document Insights** (`DocumentInsights.jsx`)

Shows derived metadata for the most recently accessed document. Not raw extracted text — only what is immediately useful.

Contents:
- Document name (truncated, 40 chars max), file type badge, file size
- Word count and chunk count
- "OCR: 91%" or "Native Text" label
- A three-line excerpt from the beginning of `extractedText`, styled as a dim blockquote
- A small "Open & Ask" button that selects this document and scrolls to Zone 4

If no document has been opened yet: one line — "No document opened yet." — no icon, no illustration, no animation.

**Right: Recent Activity** (`RecentActivity.jsx`)

A compact, scrollable list of the last 10 vault events drawn from the existing `useVaultLogs` hook. Replaces the large Activity Log card.

Each entry is a single line:
- Relative timestamp ("2 min ago")
- Short event description ("ACCESS GRANTED", "Document uploaded: report.pdf", "Chat query sent")
- Color-coded left dot: green for access granted, amber for uploads, dim for queries, red for denied

Container: `max-height: 220px`, `overflow-y: auto`, thin dark scrollbar. No card header, no "View All" link — all 10 events are within the scroll area.

### Zone 4 — Document Vault (full width)

This is where `DocumentVault.jsx` renders — the uploader, document list, and split-pane viewer/chat. Separated from Zone 3 by a `1px solid var(--vd-border-dim)` horizontal divider only — no extra padding beyond the standard grid gap.

### What is removed from the original dashboard

- The large "Access Granted" card — replaced by the Status Strip
- The large "Active Sensors" card — replaced by the Sensor Status Quick Action dropdown
- The large Activity Log card — replaced by the compact scrollable Recent Activity panel
- Any oversized empty-state cards
- Any component that shows data without helping the user decide or act

---

## SECTION 10 — FRONTEND DOCUMENT VAULT UI

### Activation

In `App.jsx`, when `isUnlocked` becomes `true`, render the four dashboard zones followed by `DocumentVault` in Zone 4. The entire unlocked view animates in via Framer Motion `initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}` over 500ms — subtle, not a dramatic slide.

### DocumentVault component

Root container for the document system. Renders as Zone 4. Contains:
- A thin section label "DOCUMENT VAULT" — 11px, letter-spacing 0.12em, color `var(--vd-text-muted)`, weight 500. A label, not a headline.
- The `DocumentUploader` component
- The `DocumentList` component
- When a document is selected: `DocumentViewer` and `DocumentChat` in a 50/50 split-pane with a draggable divider

### DocumentUploader

Use `react-dropzone`. Visual design:
- Dashed border rectangle, 12px border-radius
- Background: `rgba(110, 231, 183, 0.02)` — nearly invisible tint
- Border: `1px dashed rgba(110, 231, 183, 0.18)` (soft green, not neon)
- On hover or drag-over: border becomes solid `rgba(110, 231, 183, 0.35)`, background lifts slightly, a vertical scanning line sweeps top to bottom
- Content: a small upload icon, "Drop files here to store in vault" (sentence case, not all-caps), accepted types listed in muted small text below

After a file is dropped:
1. Show a file preview row: filename, size, file type icon
2. Show an "Upload to Vault" button
3. On upload, call `POST /api/docs/upload` on the docs service
4. Show upload progress with an animated progress bar
5. After upload, poll `GET /api/docs/:id` every 2 seconds until status is `ready` or `error`
6. During polling, show animated status text: "Extracting text…" → "Generating embeddings…" → "Ready"
7. On ready, refresh the document list

### DocumentList

Fetch from `GET /api/docs` on mount and every 10 seconds. Each document displays as a glass card with:
- File type icon (PDF: muted red, images: muted blue, text: muted grey — lucide-react icons)
- Original filename truncated to 40 chars with ellipsis
- File size as human-readable ("2.4 MB")
- Upload date as relative time ("3 hours ago")
- Processing status badge: soft green "Ready", amber pulsing "Processing", soft red "Error"
- An "Open" button that sets `selectedDocumentId` in Zustand
- A trash icon delete button with a confirmation before deletion

Card hover: `translateY(-2px)`, border brightens, 150ms transition.

Empty state: One centered line — "Your vault is empty." — no icon, no illustration, no pulsing animation.

### DocumentViewer

For PDFs: Use `react-pdf` to render inline. Show page counter and previous/next navigation inside a dark glass container.

For images: `object-fit: contain` inside a dark glass container. Add zoom in/out controls.

For text/markdown: Render `extractedText` via `react-markdown` with `remark-gfm`.

Header above viewer shows: original filename, OCR confidence ("OCR: 94%" or "Native Text"), total character count, chunk count.

### DocumentChat

The primary feature of the document system. Occupies the right half of the split pane.

**Layout**: Header "Ask about this document" (sentence case). Scrollable message history. Footer: text input + send button.

**Message rendering**:
- User messages: right-aligned, dark glass bubble
- Model messages: left-aligned, slightly lighter glass shade
- All model message content rendered via `react-markdown`
- Below each model message: a collapsible "Sources" section — chunk previews, relevance scores as percentages, short text excerpts. Styled as small muted footnotes.

**Input behavior**:
- Full-width glass text input
- Placeholder: "Ask anything about this document…"
- Enter sends, Shift+Enter adds newline
- While `isChatLoading`: disable input, show three-dot typing animation

**Streaming display**:
The chat endpoint streams via SSE. Use `fetch` with a `ReadableStream` reader to receive tokens and append them to the current model message in real time. Parse `data: [DONE]` as the stream end sentinel.

**Suggested questions** (shown when conversation is empty):
- "What is the main topic of this document?"
- "Summarize the key points"
- "What are the most important terms defined here?"
- "Are there any dates, numbers, or figures I should know about?"

Clicking a suggestion populates the input immediately.

**Conversation persistence**: Load from `GET /api/chat/history/:documentId` on mount. Include a "Clear conversation" text link (not a prominent button) that calls `DELETE /api/chat/history/:documentId` with a confirmation.

---

## SECTION 11 — UI DESIGN SYSTEM

All new components must follow these design rules consistently. The goal is professional, calm, and efficient — not futuristic or sci-fi.

### Color palette additions (append to `index.css` `:root`, never remove existing variables)

```css
--vd-black:           #07080c;
--vd-glass-bg:        rgba(16, 20, 30, 0.55);
--vd-border-dim:      rgba(255, 255, 255, 0.06);
--vd-border-hover:    rgba(255, 255, 255, 0.14);
--vd-green-soft:      #6ee7b7;
--vd-green-dim:       rgba(110, 231, 183, 0.08);
--vd-blue-soft:       #93c5fd;
--vd-blue-dim:        rgba(147, 197, 253, 0.08);
--vd-amber:           #fbbf24;
--vd-red:             #f87171;
--vd-text-primary:    #dde4ee;
--vd-text-muted:      #7a8a9e;
--vd-text-dim:        #3d4a5c;
```

**Why the palette changed from the original spec:**
- `#00ff88` (harsh neon green) → `#6ee7b7` (soft emerald) — same hue family, dramatically less glare
- `#00e5ff` (harsh neon cyan) → `#93c5fd` (soft blue) — warmer and easier to read on dark backgrounds
- `#ff2244` (aggressive red) → `#f87171` (calm coral red) — still clearly an error state without being alarming
- All dim variants have reduced opacity to prevent the glow-heavy look of the original

### Glass card standard

Every card-like surface must use:
- Background: `var(--vd-glass-bg)`
- Border: `1px solid var(--vd-border-dim)`
- Border radius: `16px`
- Backdrop filter: `blur(12px) saturate(160%)`
- Box shadow: `0 4px 24px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.04)`
- On hover: transition border to `var(--vd-border-hover)` over 200ms

Do not use `border-radius: 20px` from the original spec — 16px reads as more refined and less bubbly.

### Typography

- Labels and section headers: Outfit font, weight 600, letter-spacing 0.08em, uppercase, size 11–13px
- Body text: Inter font, weight 400, size 13–14px
- Monospace (filenames, values, status text): `'JetBrains Mono', 'Courier New', monospace`
- Do not use font sizes above 18px anywhere in the new components

### Text contrast

All text on dark backgrounds: `text-shadow: 0 1px 2px rgba(0,0,0,0.6)` for legibility. Do not use brighter text as a substitute for proper contrast.

### CSS scoping rule

All new CSS class names must be prefixed with `vd-` to prevent any collision with existing class names in the current `index.css`. This is non-negotiable.

### ScanlineOverlay component

A fixed-position div with z-index 1 and pointer-events none covering the full screen. CSS: `repeating-linear-gradient` of alternating transparent and `rgba(0,0,0,0.015)` lines spaced 3px apart. Opacity lowered from the original spec — at 1.5% it is present but does not create visual noise.

### TypewriterText component

Accepts `text` and optional `speed` (default 40ms per character). On mount, reveals text character by character. After the last character, shows a blinking cursor for 1.5 seconds then hides it. Use sparingly — only for the primary DocumentVault section label. Do not apply to every header.

---

## SECTION 12 — APP.JSX MODIFICATION INSTRUCTIONS

This is the only existing file you significantly modify. Follow these instructions precisely.

**Keep unchanged**: All existing state declarations, all polling logic, all `handleNewData` logic, the `IrisTransition` reference, the `GlitchOverlay`, the `LockScreen` component, the existing `Dashboard` component, all existing hooks.

**Changes to make**:

1. Import `LockScene` and render it as a full-screen background layer when `!isUnlocked`. The existing `LockScreen` text, badges, and mock buttons still render on top using absolute positioning.

2. Add a `useEffect` that calls `vaultStore.setUnlocked(isUnlocked)` whenever `isUnlocked` changes, to sync Zustand.

3. Pass animation trigger callbacks to `LockScene` — one for `ACCESS GRANTED` and one for `ACCESS DENIED`. Use a ref or Zustand action to signal the scene.

4. When `isUnlocked === true`, render a single `div` containing the four zones in order: `StatusStrip`, a flex row with `TalkToDocuments` and `QuickActions`, a flex row with `DocumentInsights` and `RecentActivity`, and finally `DocumentVault`. The existing `Dashboard` component's data feeds into `StatusStrip`, `RecentActivity`, and `DocumentInsights` via Zustand or props. If its original markup conflicts with the new layout, render it with `display: none` rather than deleting it.

5. Do not remove, reorder, or rename any existing JSX elements. Extend only.

---

## SECTION 13 — ENVIRONMENT VARIABLES

### vault-dashboard `.env` additions

```
VITE_DOCS_SERVICE_URL=http://localhost:4000
```

In production on Vercel, set this to the deployed docs service URL.

### vault-docs-service `.env`

```
PORT=4000
MONGODB_URI=your_mongodb_atlas_connection_string
CORS_ORIGIN=your_frontend_url
GEMINI_API_KEY=your_gemini_api_key_here
DOCS_UPLOAD_DIR=./uploads
```

There is no `ANTHROPIC_API_KEY`. Do not add one. All LLM functionality uses `GEMINI_API_KEY` via the `@google/generative-ai` SDK.

---

## SECTION 14 — LOCAL DEVELOPMENT STARTUP

Three terminals required after implementation:

- Terminal 1: `cd vault-backend && npm start` — port 3000 (existing, unchanged)
- Terminal 2: `cd vault-docs-service && npm run dev` — port 4000 (new)
- Terminal 3: `cd vault-dashboard && npm run dev` — port 5173 (existing, extended)

The React frontend calls port 3000 for all hardware/Blynk data (existing, unchanged) and port 4000 for all document operations (new).

---

## SECTION 15 — VERCEL DEPLOYMENT

Append to `vercel.json` without removing existing rules:

Add a rewrite so `/docs-api/**` routes to the deployed vault-docs-service URL. Deploy the docs service separately on Railway, Render, or Fly.io for a persistent runtime, then update `VITE_DOCS_SERVICE_URL` in Vercel environment variables accordingly.

Do not deploy vault-docs-service as a Vercel serverless function — the Tesseract.js WASM binary, file system writes, and persistent MongoDB connections are all incompatible with the serverless model.

---

## SECTION 16 — CRITICAL IMPLEMENTATION CONSTRAINTS

1. **Never await the processing pipeline in the upload request handler.** OCR and embedding generation can take 30–120 seconds. The upload endpoint must return 202 immediately. The pipeline runs asynchronously.

2. **The Three.js canvas must not block the main thread.** All geometry and material construction must happen once on mount, not per frame. Use `useMemo` for all geometries and materials.

3. **Embeddings must use the same model at query time as at indexing time.** The project uses `all-MiniLM-L6-v2` for both. Never mix models.

4. **The Gemini SSE stream must detect client disconnect.** Listen for `res.on("close", ...)`, set a flag, and break the `for await` loop to stop consuming API quota.

5. **Howler.js must initialize inside a user gesture handler.** Gate all audio on the first `mousedown` or `keydown` event, then call `Howler.ctx.resume()` before playing any sound.

6. **Do not return embedding arrays in API responses.** Each embedding is 384 floats. Strip them from all document GET responses.

7. **The lock animation must fully complete before `IrisTransition` fires.** Chain the Anime.js timeline completion callback to fire `IrisTransition`. No race conditions.

8. **All new CSS class names must be prefixed with `vd-`.** One accidental collision with an existing class name breaks the existing UI.

9. **Do not install or use `@anthropic-ai/sdk` anywhere.** If accidentally installed, remove it before committing. All LLM operations go through `@google/generative-ai`.

10. **Gemini role naming is strict.** When building conversation history for `startChat()`, use `"model"` for assistant turns — not `"assistant"`. Gemini's SDK will throw a validation error if you use `"assistant"` as a role. Roles must strictly alternate between `"user"` and `"model"`.

11. **Gemini system instruction placement.** Pass the system instruction via the `systemInstruction` field in `getGenerativeModel()`. Do not insert a system message into the `history` array — Gemini's SDK does not support a `"system"` role in the history array.

---

## SECTION 17 — TESTING CHECKLIST

Verify each of the following manually before considering the implementation complete.

**Lock screen and unlock flow**
- [ ] Lock screen renders a 3D padlock (body + dial + shackle), not a vault door
- [ ] Only the dial rotates in the idle locked state
- [ ] Clicking "Mock Grant" (MOCK_MODE) triggers: dial spin → snap → shackle opens → Access Granted text → IrisTransition — in this exact order
- [ ] Clicking "Mock Deny" triggers dial shake, red flash, and denied sound
- [ ] All three sounds play at appropriate moments after first user interaction
- [ ] No sounds play before the first mousedown or keydown event
- [ ] After full unlock sequence, dashboard zones are visible and properly laid out

**Dashboard zones**
- [ ] Status Strip shows correct connection state, sensor count, and session time in a single compact line
- [ ] "Lock Vault" in the Status Strip correctly triggers the existing lock mechanism
- [ ] Talk to Documents panel shows starter suggestion pills when no document is selected
- [ ] Talk to Documents input pre-fills DocumentChat and selects the last opened document
- [ ] Quick Actions buttons scroll to the correct sections
- [ ] Sensor Status quick action shows current sensor readings in an inline dropdown
- [ ] Document Insights shows metadata for the most recently opened document
- [ ] Recent Activity shows the last 10 events from the existing vault log, scrollable within the compact container
- [ ] No oversized empty cards appear at any state of the UI

**Document operations**
- [ ] A PDF can be uploaded via drag-and-drop
- [ ] Processing status updates from pending → processing → ready without page refresh
- [ ] An uploaded PDF renders inside DocumentViewer with page navigation
- [ ] An uploaded image has OCR text extracted (verify via `GET /api/docs/:id` `extractedText` field)
- [ ] A scanned PDF with under 200 chars extracted falls through to Tesseract OCR
- [ ] Deleting a document removes it from the list and from MongoDB
- [ ] Document list empty state shows a calm single-line message with no animation

**Chat and RAG (Gemini-powered)**
- [ ] Typing a question and pressing Enter sends it to the Gemini-powered chat endpoint
- [ ] The model response streams in token by token in real time, not all at once
- [ ] The Sources section below each model response shows chunk previews and relevance scores
- [ ] Conversation history persists after a full page refresh (loaded from MongoDB)
- [ ] "Clear conversation" deletes history from MongoDB with a confirmation step
- [ ] If no chunks match the question, the response says "I couldn't find that in the document" — not a hallucinated answer
- [ ] No `ANTHROPIC_API_KEY` references appear anywhere in the codebase or environment variable files

**Regression: existing functionality**
- [ ] The existing vault activity log still populates correctly
- [ ] The existing "Lock Now" button still locks the vault
- [ ] The existing auto-lock timer still counts down and fires correctly
- [ ] No console errors in production build (`npm run build && npm run preview`)

---

## SECTION 18 — KNOWN COMPLEXITY WARNINGS

**Gemini streaming with SSE** — The Gemini SDK's `sendMessageStream()` returns an async iterable. Iterate it with `for await` and write each chunk with `res.write("data: ...\n\n")`. Do not buffer the full response. Write `data: [DONE]\n\n` explicitly after the loop ends. Test with a question that generates a long answer to verify real streaming.

**Gemini conversation history format** — History must be `[{ role: "user", parts: [{ text }] }, { role: "model", parts: [{ text }] }]` with roles strictly alternating. If stored MongoDB history has consecutive same-role messages or begins with a model turn, Gemini will throw. Validate and repair history before passing to `startChat()`.

**Gemini system instruction** — The `systemInstruction` field is set once in `getGenerativeModel()`. Do not include it in the `history` array. Do not repeat it in the user message. It is injected automatically by the SDK on every request.

**Anime.js and R3F refs** — Anime.js mutates values directly. Pass the Three.js object's `.position` or `.rotation` as the Anime.js target via a ref. Do not drive the unlock sequence with R3F's `useFrame` — Anime.js owns the keyframes.

**Tesseract.js on Node.js** — Tesseract.js v5 uses a WASM binary that downloads the language model (~20MB) on first use. On Render or Railway, ensure outbound internet access on first startup. Consider shipping `eng.traineddata` with the repo to avoid the cold-start download.

**@xenova/transformers first load** — The `all-MiniLM-L6-v2` model (~20MB) downloads on first use and is then cached on disk. Pre-warm the embedding pipeline on server startup by running a dummy embed call inside `server.js` after MongoDB connects. This prevents the first document upload from appearing to hang.

**MongoDB on persistent runtimes** — Use a cached connection pattern. Check `mongoose.connection.readyState === 1` before calling `connect()`. Railway and Render support persistent processes, making this straightforward.

**Large chunk arrays in MongoDB** — A 50-page PDF may produce 200+ chunks. Each embedding is a 384-float BSON array (~1.5KB per chunk), approximately 300KB of embedding data per document. This is well within MongoDB's document size limit and scales to thousands of documents without issue. Add a compound index on `documentId` and `chunks.index` if query performance degrades over time.
