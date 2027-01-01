const Feedback = require('../models/Feedback');
const { notifyAdmins, createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { generateReferenceCode } = require('../utils/generateToken');
const { ROLES, FEEDBACK_STATUSES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listFeedback = asyncHandler(async (req, res) => {
  const { scope = 'own', status } = req.query;
  const filter = {};
  if (status && FEEDBACK_STATUSES.includes(status)) filter.status = status;

  // Strictly confidential: ONLY Admin may view submitted feedback company-wide.
  // HR, Team Leaders, and Employees strictly view ONLY their own submissions.
  if (req.user.role === ROLES.ADMIN && scope === 'all') {
    // authorised admin viewer
  } else {
    filter.submittedBy = req.user._id;
  }

  const items = await Feedback.find(filter)
    .populate('submittedBy', 'name email role')
    .populate('employee', 'employeeId fullName department')
    .populate('reviewedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { data: { feedback: items } });
});

const getFeedbackById = asyncHandler(async (req, res) => {
  const item = await Feedback.findById(req.params.id)
    .populate('submittedBy', 'name email role')
    .populate('employee', 'employeeId fullName')
    .populate('reviewedBy', 'name email')
    .lean();
  if (!item) throw new AppError('Feedback not found.', 404, 'NOT_FOUND');

  const isOwnerOfSubmission = String(item.submittedBy?._id || item.submittedBy) === String(req.user._id);
  if (req.user.role !== ROLES.ADMIN && !isOwnerOfSubmission) {
    throw new AppError('Confidential feedback is restricted to the submitter and authorised Administrators.', 403, 'CONFIDENTIAL_FORBIDDEN');
  }

  return sendSuccess(res, { data: { feedback: item } });
});

const submitFeedback = asyncHandler(async (req, res) => {
  const { category = 'workplace', subject, message } = req.body;
  const referenceCode = generateReferenceCode('FDB', 4);

  const feedback = await Feedback.create({
    referenceCode,
    submittedBy: req.user._id,
    employee: req.employee?._id || null,
    category,
    subject: String(subject).trim(),
    message: String(message).trim(),
    isConfidential: true,
    status: 'submitted',
  });

  await notifyAdmins({
    category: 'feedback',
    title: `Confidential Feedback: ${referenceCode}`,
    message: `New confidential feedback (${category}) was submitted for Administrator review.`,
    targetType: 'feedback',
    targetId: String(feedback._id),
    link: '/admin/feedback',
  });

  // Intentionally do NOT put confidential message text inside AuditLog description/after!
  await logAudit({
    actor: req.user,
    action: 'FEEDBACK_SUBMITTED',
    resourceType: 'Feedback',
    resourceId: String(feedback._id),
    description: `Confidential feedback ${referenceCode} submitted (content redacted for privacy).`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Confidential feedback ${referenceCode} submitted securely.`,
    data: { feedback },
  });
});

const reviewFeedback = asyncHandler(async (req, res) => {
  const { status, adminResponse = '' } = req.body;
  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) throw new AppError('Feedback not found.', 404, 'NOT_FOUND');
  if (!FEEDBACK_STATUSES.includes(status)) {
    throw new AppError('Invalid feedback status.', 400, 'INVALID_STATUS');
  }

  feedback.status = status;
  feedback.adminResponse = String(adminResponse).trim();
  feedback.reviewedBy = req.user._id;
  feedback.reviewedAt = new Date();
  await feedback.save();

  await createNotification({
    recipientId: feedback.submittedBy,
    category: 'feedback',
    title: `Feedback Reviewed: ${feedback.referenceCode}`,
    message: `An Administrator updated your confidential feedback status to ${status}.`,
    targetType: 'feedback',
    targetId: `${feedback._id}:${status}`,
    link: '/employee/feedback',
  });

  await logAudit({
    actor: req.user,
    action: 'FEEDBACK_REVIEWED',
    resourceType: 'Feedback',
    resourceId: String(feedback._id),
    description: `Confidential feedback ${feedback.referenceCode} marked ${status}.`,
    req,
  });

  return sendSuccess(res, { message: 'Feedback review saved.', data: { feedback } });
});

module.exports = { listFeedback, getFeedbackById, submitFeedback, reviewFeedback };
