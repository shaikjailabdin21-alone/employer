const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Certificate name is required'],
      trim: true,
      maxlength: 160,
    },
    issuer: {
      type: String,
      required: [true, 'Issued by is required'],
      trim: true,
      maxlength: 140,
    },
    // Optional description (stored in existing `notes` field to preserve all legacy records)
    notes: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    file: {
      originalName: { type: String, default: '' },
      storedName: { type: String, default: '' },
      mimeType: { type: String, default: '' },
      sizeBytes: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

certificateSchema.index({ user: 1, createdAt: -1 });
certificateSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Certificate', certificateSchema);
