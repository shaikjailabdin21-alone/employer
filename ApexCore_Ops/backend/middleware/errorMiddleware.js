const config = require('../config/environment');
const { sendError } = require('../utils/responseHandler');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    return sendError(res, {
      statusCode: 409,
      message: `A record with this ${field} already exists.`,
      code: 'DUPLICATE_KEY',
      errors: [{ field, message: `Duplicate value for ${field}` }],
    });
  }

  if (err?.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, {
      statusCode: 400,
      message: errors[0]?.message || 'Database validation failed.',
      code: 'MONGOOSE_VALIDATION_ERROR',
      errors,
    });
  }

  if (err?.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      message: `Invalid value provided for ${err.path}.`,
      code: 'INVALID_CAST',
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, {
      statusCode: 413,
      message: 'Uploaded file exceeds the maximum allowed size (15 MB).',
      code: 'FILE_TOO_LARGE',
    });
  }

  if (err?.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  if (err?.message && err.message.includes('AUDIT_LOG_IMMUTABLE')) {
    return sendError(res, {
      statusCode: 403,
      message: err.message,
      code: 'AUDIT_LOG_IMMUTABLE',
    });
  }

  if (config.nodeEnv !== 'test') {
    console.error('[API Error]', err);
  }

  return sendError(res, {
    statusCode: 500,
    message: config.isProd ? 'An unexpected server error occurred.' : err?.message || 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}

module.exports = { notFoundHandler, errorHandler };
