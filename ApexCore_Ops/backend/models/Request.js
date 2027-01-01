const mongoose = require('mongoose');
const { REQUEST_STATUSES, REQUEST_CATEGORIES, REQUEST_PRIORITIES } = require('../utils/constants');

const requestHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: REQUEST_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    requester: {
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
    category: {
      type: String,
      enum: REQUEST_CATEGORIES,
      default: 'other',
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'Request subject is required'],
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: [true, 'Request description is required'],
      trim: true,
      maxlength: 3000,
    },
    priority: {
      type: String,
      enum: REQUEST_PRIORITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'pending',
      index: true,
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [requestHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

requestSchema.index({ requester: 1, createdAt: -1 });
requestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Request', requestSchema);
