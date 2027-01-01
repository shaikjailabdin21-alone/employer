const express = require('express');
const { body } = require('express-validator');
const feedbackController = require('../controllers/feedbackController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', feedbackController.listFeedback);
router.get('/:id', validateObjectIdParam('id'), feedbackController.getFeedbackById);

router.post(
  '/',
  [
    body('subject').trim().isLength({ min: 3, max: 160 }).withMessage('Subject must be 3–160 characters.'),
    body('message').trim().isLength({ min: 10, max: 4000 }).withMessage('Message must be at least 10 characters.'),
  ],
  handleValidation,
  feedbackController.submitFeedback
);

router.patch(
  '/:id/review',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  [body('status').notEmpty().withMessage('Status is required.')],
  handleValidation,
  feedbackController.reviewFeedback
);

module.exports = router;
