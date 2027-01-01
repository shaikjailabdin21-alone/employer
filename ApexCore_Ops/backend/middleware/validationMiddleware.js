const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const { sendError } = require('../utils/responseHandler');

function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return sendError(res, {
      statusCode: 400,
      message: errors[0]?.message || 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors,
    });
  }
  return next();
}

function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return sendError(res, {
        statusCode: 400,
        message: `Invalid identifier for parameter "${paramName}".`,
        code: 'INVALID_ID',
      });
    }
    return next();
  };
}

module.exports = { handleValidation, validateObjectIdParam };
