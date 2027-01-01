const mongoose = require('mongoose');

const backupSchema = new mongoose.Schema(
  {
    backupId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    filename: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    storagePath: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    algorithm: {
      type: String,
      default: 'aes-256-gcm',
    },
    iv: {
      type: String,
      required: true,
    },
    authTag: {
      type: String,
      required: true,
    },
    ciphertextChecksum: {
      type: String,
      required: true,
    },
    plaintextChecksum: {
      type: String,
      required: true,
    },
    collections: {
      type: [String],
      default: [],
    },
    recordCounts: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    triggerType: {
      type: String,
      enum: ['manual', 'scheduled', 'pre_restore'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['completed', 'verified', 'corrupted', 'failed', 'restored'],
      default: 'completed',
      index: true,
    },
    retentionProtected: {
      type: Boolean,
      default: false,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    restoredAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

backupSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Backup', backupSchema);
