const { sendError } = require('../utils/responseHandler');
const { getPermissionsForRole } = require('../utils/permissions');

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

function requirePermissions(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, {
        statusCode: 401,
        message: 'Authentication required.',
        code: 'AUTH_REQUIRED',
      });
    }
    const granted = getPermissionsForRole(req.user.role);
    const hasAll = requiredPermissions.every((perm) => granted.includes(perm));
    if (!hasAll) {
      return sendError(res, {
        statusCode: 403,
        message: 'You do not have permission to access this resource.',
        code: 'FORBIDDEN_PERMISSION',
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

module.exports = { requireRoles, requirePermissions, requireOwner };
