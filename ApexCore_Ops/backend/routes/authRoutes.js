const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { requireAuth, requireAuthAllowTempPassword, extractToken } = require('../middleware/authMiddleware');
const { verifyAccessToken } = require('../services/tokenService');
const User = require('../models/User');
const { handleValidation } = require('../middleware/validationMiddleware');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimitMiddleware');
const { REGISTRATION_JOB_ROLES } = require('../utils/constants');

const router = express.Router();

function optionalAttachUser(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    User.findById(decoded.sub)
      .then((u) => {
        if (u) req.user = u;
        next();
      })
      .catch(() => next());
  } catch {
    next();
  }
}

router.post(
  '/register',
  registerLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2–100 characters.'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address.'),
    body('username')
      .optional({ values: 'falsy' })
      .trim()
      .isLength({ min: 3, max: 40 })
      .matches(/^[a-zA-Z0-9._-]+$/)
      .withMessage('Username must be 3–40 characters (letters, numbers, ., _, -).'),
    body('password').isString().isLength({ min: 1, max: 128 }).withMessage('Password is required (max 128 characters).'),
    body('jobRole')
      .optional({ values: 'falsy' })
      .trim()
      .custom((val) => REGISTRATION_JOB_ROLES.map((r) => r.toLowerCase()).includes(String(val).toLowerCase()))
      .withMessage(`Role must be one of: ${REGISTRATION_JOB_ROLES.join(', ')}.`),
  ],
  handleValidation,
  authController.register
);

router.post('/login', loginLimiter, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', optionalAttachUser, authController.logout);
router.post('/logout-all', requireAuth, authController.logoutAllSessions);
router.get('/me', requireAuthAllowTempPassword, authController.me);

router.post(
  '/change-password',
  requireAuthAllowTempPassword,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isString().isLength({ min: 1, max: 128 }).withMessage('New password is required (max 128 characters).'),
  ],
  handleValidation,
  authController.changePassword
);

module.exports = router;
