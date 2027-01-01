const { verifyStepUpPassword, validateStepUpTokenHeader } = require('../services/stepUpService');
const { sendError } = require('../utils/responseHandler');

/**
 * Enforces individual Admin Step-up verification on sensitive operations.
 * Accepts either:
 *   1) X-Step-Up-Token header (short-lived 5m token obtained from POST /api/security/step-up/verify)
 *   2) X-Step-Up-Password header or req.body.stepUpPassword (direct atomic check)
 */
async function requireStepUp(req, res, next) {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return sendError(res, {
        statusCode: 403,
        message: 'Administrator access required.',
        code: 'ADMIN_REQUIRED',
      });
    }

    const tokenHeader = req.headers['x-step-up-token'];
    if (tokenHeader && validateStepUpTokenHeader(String(tokenHeader), req.user)) {
      req.stepUpVerified = true;
      return next();
    }

    const directPassword = req.headers['x-step-up-password'] || req.body?.stepUpPassword;
    if (!directPassword) {
      return sendError(res, {
        statusCode: 403,
        message: 'Admin Step-up Security verification is required for this sensitive action.',
        code: 'STEP_UP_REQUIRED',
      });
    }

    await verifyStepUpPassword({
      userId: req.user._id,
      stepUpPassword: String(directPassword),
      req,
      issueToken: false,
    });

    // Remove raw secret immediately from req.body so no downstream handler/logger can accidentally see it
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'stepUpPassword')) {
      delete req.body.stepUpPassword;
    }

    req.stepUpVerified = true;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireStepUp };
