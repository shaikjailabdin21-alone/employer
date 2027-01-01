const User = require('../models/User');
const { comparePassword, hashPassword, validatePasswordStrength } = require('./passwordService');
const { signStepUpToken, verifyStepUpToken } = require('./tokenService');
const { STEP_UP_MAX_ATTEMPTS, STEP_UP_LOCKOUT_MS, ROLES } = require('../utils/constants');
const { AppError } = require('../utils/responseHandler');
const { logAudit } = require('./auditService');

function getStepUpStatus(user) {
  const now = Date.now();
  const lockedUntil = user.stepUpLockedUntil ? new Date(user.stepUpLockedUntil).getTime() : 0;
  const isLocked = lockedUntil > now;
  const remainingLockSeconds = isLocked ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const remainingAttempts = isLocked
    ? 0
    : Math.max(STEP_UP_MAX_ATTEMPTS - (user.stepUpFailedAttempts || 0), 0);

  return {
    configured: Boolean(user.stepUpSetAt),
    stepUpSetAt: user.stepUpSetAt || null,
    isLocked,
    lockedUntil: isLocked ? user.stepUpLockedUntil : null,
    remainingLockSeconds,
    failedAttempts: user.stepUpFailedAttempts || 0,
    remainingAttempts,
    maxAttempts: STEP_UP_MAX_ATTEMPTS,
  };
}

async function setOrChangeStepUpPassword({ userId, loginPassword, currentStepUpPassword, newStepUpPassword, req }) {
  const user = await User.findById(userId).select('+passwordHash +stepUpPasswordHash');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (user.role !== ROLES.ADMIN) {
    throw new AppError('Step-up Security is available only for Admin accounts.', 403, 'FORBIDDEN');
  }

  validatePasswordStrength(newStepUpPassword, 'Step-up password');

  // Verify current login password for initial setup or verification
  if (user.stepUpPasswordHash) {
    if (!currentStepUpPassword) {
      throw new AppError('Current Step-up password is required to change it.', 400, 'STEP_UP_CURRENT_REQUIRED');
    }
    await verifyStepUpPassword({ userId, stepUpPassword: currentStepUpPassword, req, issueToken: false });
  } else {
    if (!loginPassword) {
      throw new AppError('Your account login password is required to set up Step-up Security.', 400, 'LOGIN_PASSWORD_REQUIRED');
    }
    const loginValid = await comparePassword(loginPassword, user.passwordHash);
    if (!loginValid) {
      throw new AppError('Login password is incorrect.', 401, 'INVALID_PASSWORD');
    }
  }

  // Enforce separate secret from login password
  const matchesLogin = await comparePassword(newStepUpPassword, user.passwordHash);
  if (matchesLogin) {
    throw new AppError(
      'Step-up password must be different from your account login password.',
      400,
      'STEP_UP_MUST_DIFFER'
    );
  }

  user.stepUpPasswordHash = await hashPassword(newStepUpPassword);
  user.stepUpSetAt = new Date();
  user.stepUpFailedAttempts = 0;
  user.stepUpLockedUntil = null;
  await user.save();

  await logAudit({
    actor: user,
    action: currentStepUpPassword ? 'STEP_UP_CHANGED' : 'STEP_UP_CONFIGURED',
    resourceType: 'Security',
    resourceId: String(user._id),
    description: currentStepUpPassword
      ? 'Admin updated their individual Step-up password.'
      : 'Admin configured their individual Step-up password.',
    req,
  });

  return getStepUpStatus(user);
}

async function verifyStepUpPassword({ userId, stepUpPassword, req, issueToken = true }) {
  const user = await User.findById(userId).select('+stepUpPasswordHash');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (user.role !== ROLES.ADMIN) {
    throw new AppError('Admin access required for Step-up verification.', 403, 'FORBIDDEN');
  }

  if (!user.stepUpPasswordHash) {
    throw new AppError(
      'Step-up Security password is not configured yet. Please configure it in Security Settings first.',
      403,
      'STEP_UP_NOT_CONFIGURED'
    );
  }

  const now = Date.now();
  if (user.stepUpLockedUntil && new Date(user.stepUpLockedUntil).getTime() > now) {
    const remainingSeconds = Math.ceil((new Date(user.stepUpLockedUntil).getTime() - now) / 1000);
    throw new AppError(
      `Step-up verification is locked after too many failed attempts. Try again in ${remainingSeconds} second(s).`,
      423,
      'STEP_UP_LOCKED',
      { remainingAttempts: 0, remainingLockSeconds: remainingSeconds, lockedUntil: user.stepUpLockedUntil }
    );
  }

  // Clear expired lockout automatically before evaluating new attempt
  if (user.stepUpLockedUntil && new Date(user.stepUpLockedUntil).getTime() <= now) {
    user.stepUpFailedAttempts = 0;
    user.stepUpLockedUntil = null;
  }

  const isMatch = await comparePassword(stepUpPassword || '', user.stepUpPasswordHash);
  if (!isMatch) {
    user.stepUpFailedAttempts = (user.stepUpFailedAttempts || 0) + 1;
    const remainingAttempts = Math.max(STEP_UP_MAX_ATTEMPTS - user.stepUpFailedAttempts, 0);

    if (user.stepUpFailedAttempts >= STEP_UP_MAX_ATTEMPTS) {
      user.stepUpLockedUntil = new Date(now + STEP_UP_LOCKOUT_MS);
      await user.save();

      await logAudit({
        actor: user,
        action: 'STEP_UP_LOCKED',
        resourceType: 'Security',
        resourceId: String(user._id),
        description: `Admin Step-up locked for 5 minutes after ${STEP_UP_MAX_ATTEMPTS} failed attempts.`,
        status: 'denied',
        req,
      });

      throw new AppError(
        'Too many failed Step-up attempts. Step-up verification is locked for 5 minutes.',
        423,
        'STEP_UP_LOCKED',
        { remainingAttempts: 0, remainingLockSeconds: Math.ceil(STEP_UP_LOCKOUT_MS / 1000), lockedUntil: user.stepUpLockedUntil }
      );
    }

    await user.save();

    await logAudit({
      actor: user,
      action: 'STEP_UP_FAILED',
      resourceType: 'Security',
      resourceId: String(user._id),
      description: `Admin Step-up verification failed. ${remainingAttempts} attempt(s) remaining.`,
      status: 'failure',
      req,
    });

    throw new AppError(
      `Invalid Step-up password. ${remainingAttempts} attempt(s) remaining before a 5-minute lockout.`,
      403,
      'STEP_UP_INVALID',
      { remainingAttempts }
    );
  }

  user.stepUpFailedAttempts = 0;
  user.stepUpLockedUntil = null;
  await user.save();

  const token = issueToken ? signStepUpToken(user) : null;
  return {
    verified: true,
    stepUpToken: token,
    remainingAttempts: STEP_UP_MAX_ATTEMPTS,
  };
}

function validateStepUpTokenHeader(token, user) {
  try {
    const decoded = verifyStepUpToken(token);
    if (decoded.sub !== String(user._id)) return false;
    if ((decoded.sv || 0) !== (user.sessionVersion || 0)) return false;
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  getStepUpStatus,
  setOrChangeStepUpPassword,
  verifyStepUpPassword,
  validateStepUpTokenHeader,
};
