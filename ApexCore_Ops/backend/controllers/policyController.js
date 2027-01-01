const Policy = require('../models/Policy');
const PolicyAcknowledgement = require('../models/PolicyAcknowledgement');
const User = require('../models/User');
const { notifyUsers } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { ROLES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listPolicies = asyncHandler(async (req, res) => {
  const { status, category } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (req.user.role === ROLES.ADMIN) {
    if (status) filter.status = status;
  } else {
    filter.status = 'published';
  }

  const policies = await Policy.find(filter).sort({ updatedAt: -1 }).lean();
  const policyIds = policies.map((p) => p._id);

  const [myAcks, ackCounts] = await Promise.all([
    PolicyAcknowledgement.find({ policy: { $in: policyIds }, user: req.user._id }).lean(),
    PolicyAcknowledgement.aggregate([
      { $match: { policy: { $in: policyIds } } },
      { $group: { _id: { policy: '$policy', version: '$policyVersion' }, count: { $sum: 1 } } },
    ]),
  ]);

  const myAckMap = new Map(myAcks.map((a) => [`${a.policy}:${a.policyVersion}`, a]));
  const countMap = new Map(ackCounts.map((c) => [`${c._id.policy}:${c._id.version}`, c.count]));

  const data = policies.map((p) => {
    const currentAck = myAckMap.get(`${p._id}:${p.version}`) || null;
    return {
      ...p,
      acknowledgedCurrentVersion: Boolean(currentAck),
      myAcknowledgedAt: currentAck?.acknowledgedAt || null,
      currentVersionAckCount: countMap.get(`${p._id}:${p.version}`) || 0,
    };
  });

  return sendSuccess(res, { data: { policies: data } });
});

const getPolicyAcknowledgements = asyncHandler(async (req, res) => {
  const policy = await Policy.findById(req.params.id).lean();
  if (!policy) throw new AppError('Policy not found.', 404, 'NOT_FOUND');

  const acks = await PolicyAcknowledgement.find({ policy: policy._id })
    .populate('user', 'name email role')
    .populate('employee', 'employeeId fullName department')
    .sort({ acknowledgedAt: -1 })
    .lean();

  return sendSuccess(res, { data: { policy, acknowledgements: acks } });
});

const createPolicy = asyncHandler(async (req, res) => {
  const {
    title,
    code,
    category = 'general',
    summary = '',
    content,
    effectiveDate,
    requiresAcknowledgement = true,
    status = 'draft',
  } = req.body;

  const policy = await Policy.create({
    title: String(title).trim(),
    code: String(code).trim().toUpperCase(),
    category,
    summary: String(summary).trim(),
    content: String(content),
    version: 1,
    effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
    requiresAcknowledgement: Boolean(requiresAcknowledgement),
    status,
    publishedAt: status === 'published' ? new Date() : null,
    createdBy: req.user._id,
  });

  if (status === 'published') {
    const activeUsers = await User.find({ isActive: true, isApproved: true }).select('_id').lean();
    await notifyUsers(
      activeUsers.map((u) => u._id),
      {
        category: 'policy',
        title: `New Policy Published: ${policy.title}`,
        message: `Policy ${policy.code} (v1) has been published and requires your review.`,
        targetType: 'policy',
        targetId: `${policy._id}:v1`,
        link: '/employee/policies',
      }
    );
  }

  await logAudit({
    actor: req.user,
    action: 'POLICY_CREATED',
    resourceType: 'Policy',
    resourceId: String(policy._id),
    description: `Created policy ${policy.code} (${policy.title}) v1 [${policy.status}].`,
    after: { code: policy.code, title: policy.title, version: 1, status: policy.status },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Policy created successfully.', data: { policy } });
});

const updatePolicy = asyncHandler(async (req, res) => {
  const policy = await Policy.findById(req.params.id);
  if (!policy) throw new AppError('Policy not found.', 404, 'NOT_FOUND');

  const {
    title,
    category,
    summary,
    content,
    effectiveDate,
    requiresAcknowledgement,
    status,
    changeNote = '',
    bumpVersion = true,
  } = req.body;

  const before = { title: policy.title, version: policy.version, status: policy.status };
  const materialChange =
    (content !== undefined && content !== policy.content) ||
    (title !== undefined && String(title).trim() !== policy.title);

  // Archive prior version snapshot and increment version so employees MUST re-acknowledge!
  if (materialChange && bumpVersion && policy.status === 'published') {
    policy.versionHistory.push({
      version: policy.version,
      title: policy.title,
      summary: policy.summary,
      content: policy.content,
      changeNote: String(changeNote || 'Policy updated').trim(),
      updatedBy: req.user._id,
      updatedAt: new Date(),
    });
    policy.version += 1;
  }

  if (title !== undefined) policy.title = String(title).trim();
  if (category) policy.category = category;
  if (summary !== undefined) policy.summary = String(summary).trim();
  if (content !== undefined) policy.content = String(content);
  if (effectiveDate) policy.effectiveDate = new Date(effectiveDate);
  if (requiresAcknowledgement !== undefined) policy.requiresAcknowledgement = Boolean(requiresAcknowledgement);
  if (status) {
    policy.status = status;
    if (status === 'published' && !policy.publishedAt) policy.publishedAt = new Date();
  }
  policy.updatedBy = req.user._id;
  await policy.save();

  if (policy.status === 'published' && (materialChange || before.status !== 'published')) {
    const activeUsers = await User.find({ isActive: true, isApproved: true }).select('_id').lean();
    await notifyUsers(
      activeUsers.map((u) => u._id),
      {
        category: 'policy',
        title: `Policy Updated: ${policy.title} (v${policy.version})`,
        message: `Please review and re-acknowledge ${policy.code} version ${policy.version}.`,
        targetType: 'policy',
        targetId: `${policy._id}:v${policy.version}`,
        link: '/employee/policies',
      }
    );
  }

  await logAudit({
    actor: req.user,
    action: before.version !== policy.version ? 'POLICY_VERSION_UPDATED' : 'POLICY_UPDATED',
    resourceType: 'Policy',
    resourceId: String(policy._id),
    description:
      before.version !== policy.version
        ? `Updated policy ${policy.code} from v${before.version} to v${policy.version}; acknowledgement reset for active compliance.`
        : `Updated policy ${policy.code} (status: ${policy.status}).`,
    before,
    after: { title: policy.title, version: policy.version, status: policy.status },
    req,
  });

  return sendSuccess(res, {
    message:
      before.version !== policy.version
        ? `Policy updated to v${policy.version}. Previous acknowledgements remain in history; employees must re-acknowledge v${policy.version}.`
        : 'Policy updated successfully.',
    data: { policy },
  });
});

const acknowledgePolicy = asyncHandler(async (req, res) => {
  const policy = await Policy.findById(req.params.id);
  if (!policy || policy.status !== 'published') {
    throw new AppError('Published policy not found.', 404, 'NOT_FOUND');
  }

  const existing = await PolicyAcknowledgement.findOne({
    policy: policy._id,
    policyVersion: policy.version,
    user: req.user._id,
  });
  if (existing) {
    return sendSuccess(res, {
      message: 'You have already acknowledged this version of the policy.',
      data: { acknowledgement: existing },
    });
  }

  const acknowledgement = await PolicyAcknowledgement.create({
    policy: policy._id,
    policyVersion: policy.version,
    user: req.user._id,
    employee: req.employee?._id || null,
    acknowledgedAt: new Date(),
    ipAddress: req.ip || '',
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
  });

  await logAudit({
    actor: req.user,
    action: 'POLICY_ACKNOWLEDGED',
    resourceType: 'Policy',
    resourceId: String(policy._id),
    description: `User ${req.user.email} acknowledged ${policy.code} v${policy.version}.`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Policy ${policy.code} (v${policy.version}) acknowledged.`,
    data: { acknowledgement },
  });
});

module.exports = {
  listPolicies,
  getPolicyAcknowledgements,
  createPolicy,
  updatePolicy,
  acknowledgePolicy,
};
