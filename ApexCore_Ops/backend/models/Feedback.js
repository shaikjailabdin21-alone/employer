const mongoose = require('mongoose');
const { FEEDBACK_STATUSES, FEEDBACK_CATEGORIES } = require('../utils/constants');

const feedbackSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    submittedBy: {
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
      enum: FEEDBACK_CATEGORIES,
      default: 'workplace',
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'Feedback subject is required'],
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: [true, 'Feedback message is required'],
      trim: true,
      maxlength: 4000,
    },
    isConfidential: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: FEEDBACK_STATUSES,
      default: 'submitted',
      index: true,
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

feedbackSchema.index({ submittedBy: 1, createdAt: -1 });
feedbackSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
