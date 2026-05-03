import mongoose from 'mongoose';

const ChunkSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], default: [] },
    startChar: { type: Number, default: 0 },
    endChar: { type: Number, default: 0 },
  },
  { _id: false },
);

const DocumentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    filePath: { type: String, required: true },

    extractedText: { type: String, default: '' },
    ocrConfidence: { type: Number, default: 0 },

    chunks: { type: [ChunkSchema], default: [] },
    chunkCount: { type: Number, default: 0 },

    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'ready', 'error'],
      default: 'pending',
      index: true,
    },
    processingError: { type: String, default: null },

    uploadedAt: { type: Date, default: Date.now },
    lastQueried: { type: Date, default: null },
    queryCount: { type: Number, default: 0 },
  },
  { timestamps: false },
);

DocumentSchema.index({ uploadedAt: -1 });

export default mongoose.models.Document || mongoose.model('Document', DocumentSchema);
