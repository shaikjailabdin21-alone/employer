const mongoose = require('mongoose');
const { NOTIFICATION_CATEGORIES } = require('../utils/constants');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    targetType: {
      type: String,
      trim: true,
      default: 'general',
    },
    targetId: {
      type: String,
      trim: true,
      default: 'none',
    },
    link: {
      type: String,
      trim: true,
      default: '/notifications',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

// Deduplicate unread notifications by recipient + category + title + targetType + targetId
notificationSchema.index(
  { recipient: 1, category: 1, title: 1, targetType: 1, targetId: 1 },
  { unique: true, partialFilterExpression: { isRead: false } }
);
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
