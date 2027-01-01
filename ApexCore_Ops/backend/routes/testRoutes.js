const express = require('express');
const { body } = require('express-validator');
const testController = require('../controllers/testController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', testController.listTests);
router.get('/:id', validateObjectIdParam('id'), testController.getTestById);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  [
    body('title').trim().isLength({ min: 2, max: 140 }).withMessage('Test title is required.'),
    body('code').trim().isLength({ min: 2, max: 32 }).withMessage('Test code is required.'),
    body('weekNumber').isInt({ min: 1, max: 53 }).withMessage('Week number must be 1–53.'),
    body('testDate').isISO8601().withMessage('Valid test date is required.'),
    body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required.'),
  ],
  handleValidation,
  testController.createTest
);

router.patch('/:id', requireRoles(ROLES.ADMIN), validateObjectIdParam('id'), testController.updateTest);

module.exports = router;
