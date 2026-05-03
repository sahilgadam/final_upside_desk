import mongoose from 'mongoose';

const SourceSchema = new mongoose.Schema(
  {
    chunkIndex: Number,
    relevanceScore: Number,
    preview: String,
  },
  { _id: false },
);

const MessageSchema = new mongoose.Schema(
  {
    // Gemini uses "model" for assistant turns — not "assistant".
    role: { type: String, enum: ['user', 'model'], required: true },
    content: { type: String, required: true },
    sourcedChunks: { type: [SourceSchema], default: [] },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ConversationSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    messages: { type: [MessageSchema], default: [] },
  },
  { timestamps: true },
);

export default mongoose.models.Conversation ||
  mongoose.model('Conversation', ConversationSchema);
