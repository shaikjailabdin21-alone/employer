const crypto = require('crypto');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Notification = require('../models/Notification');
const {
  hashPassword,
  comparePassword,
  validatePasswordStrength,
} = require('../services/passwordService');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  hashRefreshToken,
} = require('../services/tokenService');
const { logAudit } = require('../services/auditService');
const { notifyAdmins } = require('../services/notificationService');
const { getStepUpStatus } = require('../services/stepUpService');
const {
  APPROVAL_STATUSES,
  ACCOUNT_STATUSES,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCKOUT_MS,
  ROLES,
  REGISTRATION_JOB_ROLES,
} = require('../utils/constants');
const { serializeAuthUser } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

/**
 * Direct employee self-registration (no OTP, no email verification).
 * Auto-approves the new Employee account, links an Employee profile via MongoDB ObjectId
 * with a unique Employee ID, preserves the chosen password, and allows immediate Sign In.
 */
async function ensureDefaultDepartment() {
  let dept = await Department.findOne({ status: 'active' }).sort({ createdAt: 1 });
  if (!dept) {
    dept = await Department.create({
      name: 'General Operations',
      code: 'GEN',
      description: 'Default department for self-registered employees.',
      status: 'active',
    });
  }
  return dept;
}

async function generateUniqueEmployeeId() {
  let seq = (await Employee.countDocuments()) + 1;
  while (seq < 1000000) {
    const candidate = `FL-${String(seq).padStart(4, '0')}`;
    const exists = await Employee.exists({ employeeId: candidate });
    if (!exists) return candidate;
    seq += 1;
  }
  return `FL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

const register = asyncHandler(async (req, res) => {
  const { name, email, username, password, confirmPassword, jobRole, designation } = req.body;

  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError('Password and confirm password do not match.', 400, 'PASSWORD_MISMATCH');
  }
  validatePasswordStrength(password, 'Password');

  const rawJobRole = String(jobRole || designation || '').trim();
  const matchedJobRole = rawJobRole
    ? REGISTRATION_JOB_ROLES.find((r) => r.toLowerCase() === rawJobRole.toLowerCase())
    : null;
  if (rawJobRole && !matchedJobRole) {
    throw new AppError(`Role must be one of: ${REGISTRATION_JOB_ROLES.join(', ')}.`, 400, 'INVALID_JOB_ROLE');
  }
  const assignedDesignation = matchedJobRole || 'Employee';

  const normalizedEmail = String(email).trim().toLowerCase();
  const emailDup = await User.findOne({ email: normalizedEmail });
  if (emailDup) {
    throw new AppError('An account with this email already exists.', 409, 'DUPLICATE_ACCOUNT');
  }

  let normalizedUsername;
  if (username && String(username).trim()) {
    normalizedUsername = String(username).trim().toLowerCase();
    const usernameDup = await User.findOne({ username: normalizedUsername });
    if (usernameDup) {
      throw new AppError('An account with this username already exists.', 409, 'DUPLICATE_ACCOUNT');
    }
  } else {
    // Auto-derive a unique lowercase username from email prefix when not supplied
    const base = normalizedEmail
      .split('@')[0]
      .replace(/[^a-z0-9._-]/g, '.')
      .replace(/\.+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 30);
    const seed = base.length >= 3 ? base : 'user';
    normalizedUsername = seed;
    let suffix = 0;
    while (await User.exists({ username: normalizedUsername })) {
      suffix += 1;
      const tag = suffix <= 9 ? String(suffix) : crypto.randomBytes(2).toString('hex');
      normalizedUsername = `${seed}.${tag}`.slice(0, 40);
    }
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    username: normalizedUsername,
    passwordHash,
    role: ROLES.EMPLOYEE,
    approvalStatus: APPROVAL_STATUSES.APPROVED,
    isApproved: true,
    approvedAt: now,
    isActive: true,
    accountStatus: ACCOUNT_STATUSES.ACTIVE,
    lastLoginAt: now,
  });

  // Issue JWT session immediately so newly registered users enter the dashboard automatically
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(refreshToken);
  await user.save();

  // Create linked Employee record using MongoDB ObjectId user._id and a unique Employee ID
  const department = await ensureDefaultDepartment();
  let employee = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const employeeId = await generateUniqueEmployeeId();
    try {
      employee = await Employee.create({
        user: user._id,
        employeeId,
        fullName: user.name,
        email: user.email,
        department: department._id,
        designation: assignedDesignation,
        joiningDate: now,
        employmentStatus: 'active',
        createdBy: user._id,
      });
      break;
    } catch (err) {
      if (err?.code !== 11000 || attempt === 4) throw err;
    }
  }

  const populatedEmployee = await Employee.findById(employee._id)
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .lean();

  setAuthCookies(res, accessToken, refreshToken);

  await notifyAdmins({
    category: 'registration',
    title: 'New Employee Registered',
    message: `${user.name} (${user.email}) registered as ${assignedDesignation} (${employee.employeeId}).`,
    targetType: 'employee',
    targetId: String(employee._id),
    link: '/admin/employees',
  });

  await logAudit({
    actor: user,
    action: 'USER_REGISTERED',
    resourceType: 'User',
    resourceId: String(user._id),
    description: `Self-registration completed for ${user.email} as ${assignedDesignation} (${employee.employeeId}); auto-signed in.`,
    after: {
      email: user.email,
      username: user.username,
      approvalStatus: user.approvalStatus,
      employeeId: employee.employeeId,
      designation: assignedDesignation,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully. Welcome to FULLNESS LABS RECORDS!',
    data: {
      user: serializeAuthUser(user),
      employee: populatedEmployee,
      mustChangePassword: false,
      stepUpStatus: null,
      accessToken,
      userId: user._id,
      email: user.email,
      username: user.username,
      role: user.role,
      employeeId: employee.employeeId,
      designation: assignedDesignation,
      approvalStatus: user.approvalStatus,
      isApproved: true,
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || req.body.email || req.body.username || '')
    .trim()
    .toLowerCase();
  const password = String(req.body.password || '');

  if (!identifier || !password) {
    throw new AppError('Email or username and password are required.', 400, 'MISSING_CREDENTIALS');
  }

  const user = await User.findOne({
    $or: [{ email: identifier }, { username: identifier }],
  }).select('+passwordHash +refreshTokenHash');

  if (!user) {
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }

  const now = Date.now();
  if (user.loginLockedUntil && new Date(user.loginLockedUntil).getTime() > now) {
    const mins = Math.ceil((new Date(user.loginLockedUntil).getTime() - now) / 60000);
    throw new AppError(
      `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      423,
      'LOGIN_LOCKED'
    );
  }

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= LOGIN_MAX_ATTEMPTS) {
      user.loginLockedUntil = new Date(now + LOGIN_LOCKOUT_MS);
    }
    await user.save();

    await logAudit({
      actor: user,
      action: 'LOGIN_FAILED',
      resourceType: 'Auth',
      resourceId: String(user._id),
      description: `Failed login attempt for ${user.email}.`,
      status: 'failure',
      req,
    });
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.approvalStatus === APPROVAL_STATUSES.REJECTED) {
    throw new AppError(
      user.rejectionReason
        ? `Your registration was declined: ${user.rejectionReason}`
        : 'Your registration was declined by an Administrator.',
      403,
      'ACCOUNT_REJECTED'
    );
  }

  if (!user.isApproved || user.approvalStatus !== APPROVAL_STATUSES.APPROVED) {
    throw new AppError(
      'Your account is pending Administrator approval.',
      403,
      'ACCOUNT_PENDING_APPROVAL'
    );
  }

  if (!user.isActive || user.accountStatus === ACCOUNT_STATUSES.DISABLED) {
    throw new AppError(
      'This account has been disabled. Please contact an Administrator.',
      403,
      'ACCOUNT_DISABLED'
    );
  }

  user.failedLoginAttempts = 0;
  user.loginLockedUntil = null;
  user.lastLoginAt = new Date();

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(refreshToken);
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);

  const employee = await Employee.findOne({ user: user._id })
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .lean();

  await logAudit({
    actor: user,
    action: 'LOGIN_SUCCESS',
    resourceType: 'Auth',
    resourceId: String(user._id),
    description: `${user.role} account ${user.email} signed in.`,
    req,
  });

  return sendSuccess(res, {
    message: user.mustChangePassword
      ? 'Login successful. You must change your temporary password before continuing.'
      : 'Login successful.',
    data: {
      user: serializeAuthUser(user),
      employee: employee || null,
      mustChangePassword: Boolean(user.mustChangePassword),
      stepUpStatus: user.role === ROLES.ADMIN ? getStepUpStatus(user) : null,
      accessToken,
    },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.apex_refresh || req.body?.refreshToken;
  if (!token) {
    throw new AppError('Refresh token missing.', 401, 'REFRESH_REQUIRED');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    throw new AppError('Invalid or expired refresh token.', 401, 'REFRESH_INVALID');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (
    !user ||
    !user.isActive ||
    !user.isApproved ||
    (decoded.sv || 0) !== (user.sessionVersion || 0) ||
    !user.refreshTokenHash ||
    user.refreshTokenHash !== hashRefreshToken(token)
  ) {
    clearAuthCookies(res);
    throw new AppError('Session is no longer valid.', 401, 'SESSION_INVALIDATED');
  }

  const newAccess = signAccessToken(user);
  const newRefresh = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(newRefresh);
  await user.save();

  setAuthCookies(res, newAccess, newRefresh);
  return sendSuccess(res, {
    message: 'Session refreshed.',
    data: { accessToken: newAccess },
  });
});

const logout = asyncHandler(async (req, res) => {
  clearAuthCookies(res);
  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, { refreshTokenHash: null });
    await logAudit({
      actor: req.user,
      action: 'LOGOUT',
      resourceType: 'Auth',
      resourceId: String(req.user._id),
      description: `User ${req.user.email} signed out.`,
      req,
    });
  }
  return sendSuccess(res, { message: 'Signed out successfully.' });
});

const logoutAllSessions = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  user.refreshTokenHash = null;
  await user.save();
  clearAuthCookies(res);

  await logAudit({
    actor: user,
    action: 'LOGOUT_ALL_SESSIONS',
    resourceType: 'Auth',
    resourceId: String(user._id),
    description: 'User invalidated all active sessions.',
    req,
  });

  return sendSuccess(res, { message: 'All active sessions have been signed out.' });
});

const me = asyncHandler(async (req, res) => {
  const employee = await Employee.findOne({ user: req.user._id })
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .lean();
  const unreadNotifications = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  return sendSuccess(res, {
    data: {
      user: serializeAuthUser(req.user),
      employee: employee || null,
      unreadNotifications,
      mustChangePassword: Boolean(req.user.mustChangePassword),
      stepUpStatus: req.user.role === ROLES.ADMIN ? getStepUpStatus(req.user) : null,
    },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new AppError('New password and confirm password do not match.', 400, 'PASSWORD_MISMATCH');
  }
  validatePasswordStrength(newPassword, 'New password');

  const user = await User.findById(req.user._id).select('+passwordHash +stepUpPasswordHash');
  const validCurrent = await comparePassword(currentPassword || '', user.passwordHash);
  if (!validCurrent) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const sameAsCurrent = await comparePassword(newPassword, user.passwordHash);
  if (sameAsCurrent) {
    throw new AppError('New password must be different from your current password.', 400, 'PASSWORD_REUSE');
  }

  if (user.stepUpPasswordHash) {
    const matchesStepUp = await comparePassword(newPassword, user.stepUpPasswordHash);
    if (matchesStepUp) {
      throw new AppError(
        'Login password must be different from your Step-up Security password.',
        400,
        'PASSWORD_MATCHES_STEP_UP'
      );
    }
  }

  const wasTemp = Boolean(user.isTempPassword || user.mustChangePassword);
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  user.isTempPassword = false;
  user.passwordChangedAt = new Date();
  user.sessionVersion = (user.sessionVersion || 0) + 1;

  const newAccess = signAccessToken(user);
  const newRefresh = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(newRefresh);
  await user.save();

  setAuthCookies(res, newAccess, newRefresh);

  await logAudit({
    actor: user,
    action: wasTemp ? 'TEMP_PASSWORD_CHANGED' : 'PASSWORD_CHANGED',
    resourceType: 'Auth',
    resourceId: String(user._id),
    description: wasTemp
      ? 'Temporary password permanently replaced and invalidated.'
      : 'Account login password changed and prior sessions invalidated.',
    req,
  });

  return sendSuccess(res, {
    message: wasTemp
      ? 'Temporary password replaced successfully. You now have full access.'
      : 'Password updated successfully.',
    data: {
      user: serializeAuthUser(user),
      mustChangePassword: false,
      accessToken: newAccess,
    },
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAllSessions,
  me,
  changePassword,
};
