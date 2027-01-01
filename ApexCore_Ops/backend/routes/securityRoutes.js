const express = require('express');
const { body } = require('express-validator');
const securityController = require('../controllers/securityController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles, requireOwner } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth, requireRoles(ROLES.ADMIN));

router.get('/status', securityController.getSecurityStatus);

router.post(
  '/step-up/setup',
  [
    body('loginPassword').notEmpty().withMessage('Account login password is required.'),
    body('newStepUpPassword').isString().isLength({ min: 1, max: 128 }).withMessage('Step-up password is required (max 128 characters).'),
  ],
  handleValidation,
  securityController.setupStepUp
);

router.post(
  '/step-up/change',
  [
    body('currentStepUpPassword').notEmpty().withMessage('Current Step-up password is required.'),
    body('newStepUpPassword').isString().isLength({ min: 1, max: 128 }).withMessage('New Step-up password is required (max 128 characters).'),
  ],
  handleValidation,
  securityController.changeStepUp
);

router.post(
  '/step-up/verify',
  [body('stepUpPassword').notEmpty().withMessage('Step-up password is required.')],
  handleValidation,
  securityController.verifyStepUp
);

// Owner/Super Admin ONLY high-impact system reset (preserves AuditLog & takes pre-reset backup)
router.post('/system-reset', requireOwner, requireStepUp, securityController.systemReset);

module.exports = router;
