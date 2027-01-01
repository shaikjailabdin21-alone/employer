const User = require('../models/User');
const Employee = require('../models/Employee');
const { verifyAccessToken } = require('../services/tokenService');
const { sendError } = require('../utils/responseHandler');

function extractToken(req) {
  if (req.cookies && req.cookies.apex_access) {
    return req.cookies.apex_access;
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function authenticate(req, res, next, { allowPasswordChangeRequired = false } = {}) {
  try {
    const token = extractToken(req);
    if (!token) {
      return sendError(res, {
        statusCode: 401,
        message: 'Authentication required. Please sign in.',
        code: 'AUTH_REQUIRED',
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return sendError(res, {
        statusCode: 401,
        message: 'Your session is invalid or has expired. Please sign in again.',
        code: 'TOKEN_INVALID',
      });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return sendError(res, {
        statusCode: 401,
        message: 'Account no longer exists.',
        code: 'USER_NOT_FOUND',
      });
    }

    // Immediate session invalidation when sessionVersion increments (logout-all, password change, resignation)
    if ((decoded.sv || 0) !== (user.sessionVersion || 0)) {
      return sendError(res, {
        statusCode: 401,
        message: 'Your session has been invalidated. Please sign in again.',
        code: 'SESSION_INVALIDATED',
      });
    }

    if (!user.isActive || user.accountStatus === 'disabled') {
      return sendError(res, {
        statusCode: 403,
        message: 'This account has been disabled. Contact an Administrator.',
        code: 'ACCOUNT_DISABLED',
      });
    }

    if (!user.isApproved || user.approvalStatus !== 'approved') {
      return sendError(res, {
        statusCode: 403,
        message: 'Your account is pending Administrator approval.',
        code: 'ACCOUNT_NOT_APPROVED',
      });
    }

    if (user.mustChangePassword && !allowPasswordChangeRequired) {
      return sendError(res, {
        statusCode: 403,
        message: 'Password change required before accessing this resource.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    const employee = await Employee.findOne({ user: user._id })
      .select('employeeId fullName department primaryTeam employmentStatus designation')
      .lean();

    req.user = user;
    req.employee = employee || null;
    req.authDecoded = decoded;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAuth(req, res, next) {
  return authenticate(req, res, next, { allowPasswordChangeRequired: false });
}

function requireAuthAllowTempPassword(req, res, next) {
  return authenticate(req, res, next, { allowPasswordChangeRequired: true });
}

module.exports = { requireAuth, requireAuthAllowTempPassword, extractToken };
