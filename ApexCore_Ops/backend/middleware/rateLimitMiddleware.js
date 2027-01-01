const rateLimit = require('express-rate-limit');
const config = require('../config/environment');

const isTest = config.nodeEnv === 'test';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 5000 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests from this IP. Please slow down and try again shortly.',
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'LOGIN_RATE_LIMIT',
    message: 'Too many login attempts. Please wait before trying again.',
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 500 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'REGISTER_RATE_LIMIT',
    message: 'Too many registration attempts from this IP. Please try again later.',
  },
});

module.exports = { apiLimiter, loginLimiter, registerLimiter };
