const express = require('express');
const { body } = require('express-validator');
const requestController = require('../controllers/requestController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', requestController.listRequests);

router.post(
  '/',
  [
    body('subject').trim().isLength({ min: 3, max: 160 }).withMessage('Subject must be 3–160 characters.'),
    body('description').trim().isLength({ min: 5, max: 3000 }).withMessage('Description is required.'),
  ],
  handleValidation,
  requestController.createRequest
);

router.patch(
  '/:id/respond',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  [body('status').notEmpty().withMessage('Status is required.')],
  handleValidation,
  requestController.respondToRequest
);

module.exports = router;
