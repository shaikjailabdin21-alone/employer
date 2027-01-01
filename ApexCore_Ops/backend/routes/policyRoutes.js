const express = require('express');
const { body } = require('express-validator');
const policyController = require('../controllers/policyController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', policyController.listPolicies);
router.get(
  '/:id/acknowledgements',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  policyController.getPolicyAcknowledgements
);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  requireStepUp,
  [
    body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Policy title is required.'),
    body('code').trim().isLength({ min: 2, max: 32 }).withMessage('Policy code is required.'),
    body('content').trim().isLength({ min: 10 }).withMessage('Policy content must be at least 10 characters.'),
  ],
  handleValidation,
  policyController.createPolicy
);

router.patch(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  requireStepUp,
  policyController.updatePolicy
);

router.post('/:id/acknowledge', validateObjectIdParam('id'), policyController.acknowledgePolicy);

module.exports = router;
