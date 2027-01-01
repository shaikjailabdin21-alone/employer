const Request = require('../models/Request');
const { notifyAdmins, createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { generateReferenceCode } = require('../utils/generateToken');
const { ROLES, REQUEST_STATUSES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listRequests = asyncHandler(async (req, res) => {
  const { scope = 'own', status } = req.query;
  const filter = {};
  if (status && REQUEST_STATUSES.includes(status)) filter.status = status;

  // ONLY Admin may view company-wide requests; HR/TL/Employee strictly see only their own!
  if (req.user.role === ROLES.ADMIN && scope === 'all') {
    // all requests
  } else {
    filter.requester = req.user._id;
  }

  const requests = await Request.find(filter)
    .populate('requester', 'name email role')
    .populate('employee', 'employeeId fullName department')
    .populate('respondedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { data: { requests } });
});

const createRequest = asyncHandler(async (req, res) => {
  const { category = 'other', subject, description, priority = 'medium' } = req.body;
  const ticketNumber = generateReferenceCode('REQ', 4);

  const request = await Request.create({
    ticketNumber,
    requester: req.user._id,
    employee: req.employee?._id || null,
    category,
    subject: String(subject).trim(),
    description: String(description).trim(),
    priority,
    status: 'pending',
    history: [{ status: 'pending', note: 'Request submitted', updatedBy: req.user._id }],
  });

  await notifyAdmins({
    category: 'request',
    title: `New Request: ${ticketNumber}`,
    message: `${req.user.name} submitted a ${category} request: ${request.subject}.`,
    targetType: 'request',
    targetId: String(request._id),
    link: '/admin/requests',
  });

  await logAudit({
    actor: req.user,
    action: 'REQUEST_CREATED',
    resourceType: 'Request',
    resourceId: String(request._id),
    description: `Submitted request ${ticketNumber} (${category}).`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Request ${ticketNumber} submitted successfully.`,
    data: { request },
  });
});

const respondToRequest = asyncHandler(async (req, res) => {
  const { status, adminResponse = '' } = req.body;
  const request = await Request.findById(req.params.id);
  if (!request) throw new AppError('Request not found.', 404, 'NOT_FOUND');

  if (!REQUEST_STATUSES.includes(status)) {
    throw new AppError('Invalid request status.', 400, 'INVALID_STATUS');
  }

  const before = { status: request.status };
  request.status = status;
  request.adminResponse = String(adminResponse).trim();
  request.respondedBy = req.user._id;
  request.respondedAt = new Date();
  request.history.push({
    status,
    note: request.adminResponse || `Status updated to ${status}`,
    updatedBy: req.user._id,
    updatedAt: new Date(),
  });
  await request.save();

  await createNotification({
    recipientId: request.requester,
    category: 'request',
    title: `Request Updated: ${request.ticketNumber}`,
    message: `Your request "${request.subject}" status is now ${status}.`,
    targetType: 'request',
    targetId: `${request._id}:${status}`,
    link: '/employee/requests',
  });

  await logAudit({
    actor: req.user,
    action: 'REQUEST_RESPONDED',
    resourceType: 'Request',
    resourceId: String(request._id),
    description: `Updated request ${request.ticketNumber} from ${before.status} to ${status}.`,
    before,
    after: { status },
    req,
  });

  return sendSuccess(res, { message: 'Request response saved.', data: { request } });
});

module.exports = { listRequests, createRequest, respondToRequest };
