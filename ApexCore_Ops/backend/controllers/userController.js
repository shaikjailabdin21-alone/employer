const User = require('../models/User');
const Employee = require('../models/Employee');
const { createTemporaryPasswordBundle } = require('../services/passwordService');
const { logAudit } = require('../services/auditService');
const { ACCOUNT_STATUSES, APPROVAL_STATUSES, ALL_ROLES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listUsers = asyncHandler(async (req, res) => {
  const { role, status, search } = req.query;
  const filter = {};
  if (role && ALL_ROLES.includes(role)) filter.role = role;
  if (status) filter.accountStatus = status;
  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { username: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).lean();
  const userIds = users.map((u) => u._id);
  const employees = await Employee.find({ user: { $in: userIds } })
    .select('user employeeId department primaryTeam employmentStatus designation')
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .lean();

  const empMap = new Map(employees.map((e) => [String(e.user), e]));
  const enriched = users.map((u) => ({
    ...u,
    hasStepUpConfigured: Boolean(u.stepUpSetAt),
    employee: empMap.get(String(u._id)) || null,
  }));

  return sendSuccess(res, { data: { users: enriched } });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, username, role = 'employee' } = req.body;
  if (!ALL_ROLES.includes(role)) {
    throw new AppError('Invalid role specified.', 400, 'INVALID_ROLE');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedUsername = String(username).trim().toLowerCase();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  });
  if (existing) {
    throw new AppError('Email or username is already registered.', 409, 'DUPLICATE_USER');
  }

  const { temporaryPassword, passwordHash } = await createTemporaryPasswordBundle();

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    username: normalizedUsername,
    passwordHash,
    role,
    approvalStatus: APPROVAL_STATUSES.APPROVED,
    isApproved: true,
    approvedBy: req.user._id,
    approvedAt: new Date(),
    isActive: true,
    accountStatus: ACCOUNT_STATUSES.ACTIVE,
    mustChangePassword: true,
    isTempPassword: true,
    createdBy: req.user._id,
  });

  await logAudit({
    actor: req.user,
    action: 'ADMIN_USER_CREATED',
    resourceType: 'User',
    resourceId: String(user._id),
    description: `Admin created ${role} account for ${user.email} with a single-display 14-char temporary password.`,
    after: { email: user.email, username: user.username, role, mustChangePassword: true },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User account created. Copy the temporary password now — it will only be displayed once.',
    data: {
      user: user.toJSON(),
      temporaryPassword, // Returned ONCE only; never stored in plaintext or logged
    },
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive, role } = req.body;

  const target = await User.findById(id);
  if (!target) throw new AppError('User account not found.', 404, 'NOT_FOUND');

  if (target.isOwner && !req.user.isOwner) {
    throw new AppError('Only the Owner / Super Admin can modify the Owner account.', 403, 'OWNER_PROTECTED');
  }
  if (target.isOwner && isActive === false) {
    throw new AppError('The Owner / Super Admin account cannot be disabled.', 400, 'OWNER_DISABLE_BLOCKED');
  }

  const before = { isActive: target.isActive, accountStatus: target.accountStatus, role: target.role };

  if (typeof isActive === 'boolean') {
    target.isActive = isActive;
    target.accountStatus = isActive ? ACCOUNT_STATUSES.ACTIVE : ACCOUNT_STATUSES.DISABLED;
    if (!isActive) {
      target.sessionVersion = (target.sessionVersion || 0) + 1;
      target.refreshTokenHash = null;
    }
  }

  if (role && ALL_ROLES.includes(role)) {
    if (target.isOwner && role !== 'admin') {
      throw new AppError('The Owner / Super Admin role cannot be downgraded.', 400, 'OWNER_ROLE_LOCKED');
    }
    target.role = role;
    target.sessionVersion = (target.sessionVersion || 0) + 1;
  }

  await target.save();

  await logAudit({
    actor: req.user,
    action: 'USER_ACCOUNT_UPDATED',
    resourceType: 'User',
    resourceId: String(target._id),
    description: `Updated account ${target.email} status/role.`,
    before,
    after: { isActive: target.isActive, accountStatus: target.accountStatus, role: target.role },
    req,
  });

  return sendSuccess(res, {
    message: 'User account updated successfully.',
    data: { user: target.toJSON() },
  });
});

module.exports = { listUsers, createUser, updateUserStatus };
