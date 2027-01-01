const { sendError } = require('../utils/responseHandler');

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, {
        statusCode: 401,
        message: 'Authentication required.',
        code: 'AUTH_REQUIRED',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, {
        statusCode: 403,
        message: 'You do not have permission to perform this action.',
        code: 'FORBIDDEN_ROLE',
      });
    }
    return next();
  };
}

function requireOwner(req, res, next) {
  if (!req.user || req.user.role !== 'admin' || !req.user.isOwner) {
    return sendError(res, {
      statusCode: 403,
      message: 'This high-impact operation is restricted to the Owner / Super Admin account.',
      code: 'OWNER_REQUIRED',
    });
  }
  return next();
}

module.exports = { requireRoles, requireOwner };
