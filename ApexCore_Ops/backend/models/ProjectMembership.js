const mongoose = require('mongoose');
const { MEMBERSHIP_STATUSES } = require('../utils/constants');

const projectMembershipSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    roleInProject: {
      type: String,
      enum: ['owner', 'lead', 'member', 'viewer'],
      default: 'member',
    },
    status: {
      type: String,
      enum: MEMBERSHIP_STATUSES,
      default: 'active',
      index: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    leftAt: {
      type: Date,
      default: null,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    removedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    removalReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

// Prevent duplicate active memberships while preserving any number of historical rows
projectMembershipSchema.index(
  { project: 1, employee: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);
projectMembershipSchema.index({ project: 1, status: 1 });
projectMembershipSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('ProjectMembership', projectMembershipSchema);
