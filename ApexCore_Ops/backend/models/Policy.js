const mongoose = require('mongoose');
const { POLICY_STATUSES, POLICY_CATEGORIES } = require('../utils/constants');

const policyVersionSchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    title: { type: String, required: true },
    summary: { type: String, default: '' },
    content: { type: String, required: true },
    changeNote: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const policySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Policy title is required'],
      trim: true,
      maxlength: 160,
    },
    code: {
      type: String,
      required: [true, 'Policy code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
    },
    category: {
      type: String,
      enum: POLICY_CATEGORIES,
      default: 'general',
      index: true,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    content: {
      type: String,
      required: [true, 'Policy content is required'],
      maxlength: 50000,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    effectiveDate: {
      type: Date,
      default: Date.now,
    },
    requiresAcknowledgement: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: POLICY_STATUSES,
      default: 'draft',
      index: true,
    },
    versionHistory: {
      type: [policyVersionSchema],
      default: [],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Policy', policySchema);
