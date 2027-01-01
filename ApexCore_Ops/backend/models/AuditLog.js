const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      immutable: true,
    },
    actorName: { type: String, default: 'System', immutable: true },
    actorEmail: { type: String, default: '', immutable: true },
    actorRole: { type: String, default: 'system', immutable: true },
    action: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
      immutable: true,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
      index: true,
      immutable: true,
    },
    resourceId: {
      type: String,
      default: '',
      index: true,
      immutable: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 1000,
      immutable: true,
    },
    before: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    after: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {}, immutable: true },
    ipAddress: { type: String, default: '', immutable: true },
    userAgent: { type: String, default: '', immutable: true },
    status: {
      type: String,
      enum: ['success', 'failure', 'denied'],
      default: 'success',
      immutable: true,
    },
    previousHash: { type: String, required: true, immutable: true },
    entryHash: { type: String, required: true, unique: true, immutable: true },
    timestamp: { type: Date, default: Date.now, index: true, immutable: true },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

function rejectMutation() {
  throw new Error('AUDIT_LOG_IMMUTABLE: Audit history records are append-only and cannot be modified or deleted.');
}

auditLogSchema.pre('updateOne', rejectMutation);
auditLogSchema.pre('updateMany', rejectMutation);
auditLogSchema.pre('findOneAndUpdate', rejectMutation);
auditLogSchema.pre('replaceOne', rejectMutation);
auditLogSchema.pre('deleteOne', { document: true, query: true }, rejectMutation);
auditLogSchema.pre('deleteMany', rejectMutation);
auditLogSchema.pre('findOneAndDelete', rejectMutation);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ actor: 1, timestamp: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
