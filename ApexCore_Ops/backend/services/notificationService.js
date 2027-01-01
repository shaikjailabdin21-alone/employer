const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Creates a notification with strict unread deduplication on:
 * (recipient, category, title, targetType, targetId).
 */
async function createNotification({
  recipientId,
  category,
  title,
  message,
  targetType = 'general',
  targetId = 'none',
  link = '/notifications',
  metadata = {},
}) {
  if (!recipientId) return null;

  // Never notify inactive or unapproved users
  const recipient = await User.findById(recipientId).select('isActive isApproved role').lean();
  if (!recipient || !recipient.isActive || !recipient.isApproved) {
    return null;
  }

  const normalizedTargetType = String(targetType || 'general');
  const normalizedTargetId = String(targetId || 'none');

  const existingUnread = await Notification.findOne({
    recipient: recipientId,
    category,
    title,
    targetType: normalizedTargetType,
    targetId: normalizedTargetId,
    isRead: false,
  });

  if (existingUnread) {
    return { notification: existingUnread, deduplicated: true };
  }

  try {
    const notification = await Notification.create({
      recipient: recipientId,
      category,
      title,
      message,
      targetType: normalizedTargetType,
      targetId: normalizedTargetId,
      link,
      metadata,
    });
    return { notification, deduplicated: false };
  } catch (err) {
    if (err?.code === 11000) {
      const existing = await Notification.findOne({
        recipient: recipientId,
        category,
        title,
        targetType: normalizedTargetType,
        targetId: normalizedTargetId,
        isRead: false,
      });
      return { notification: existing, deduplicated: true };
    }
    throw err;
  }
}

async function notifyUsers(recipientIds, payload) {
  const uniqueIds = [...new Set((recipientIds || []).filter(Boolean).map((id) => String(id)))];
  const results = [];
  for (const id of uniqueIds) {
    const res = await createNotification({ recipientId: id, ...payload });
    if (res) results.push(res);
  }
  return results;
}

async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin', isActive: true, isApproved: true }).select('_id').lean();
  return notifyUsers(
    admins.map((a) => a._id),
    payload
  );
}

module.exports = { createNotification, notifyUsers, notifyAdmins };
