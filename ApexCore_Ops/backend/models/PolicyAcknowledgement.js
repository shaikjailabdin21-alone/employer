const mongoose = require('mongoose');

const policyAcknowledgementSchema = new mongoose.Schema(
  {
    policy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Policy',
      required: true,
      index: true,
    },
    policyVersion: {
      type: Number,
      required: true,
      min: 1,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: Date.now,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Each user can acknowledge a specific version of a policy once;
// new policy versions require a brand-new acknowledgement while preserving prior version history!
policyAcknowledgementSchema.index({ policy: 1, policyVersion: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('PolicyAcknowledgement', policyAcknowledgementSchema);
