const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth, requireRoles(ROLES.ADMIN));

router.get('/', userController.listUsers);

router.post(
  '/',
  requireStepUp,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('username').trim().isLength({ min: 3, max: 40 }).withMessage('Username is required.'),
    body('role').optional().isIn(Object.values(ROLES)).withMessage('Invalid role.'),
  ],
  handleValidation,
  userController.createUser
);

router.patch('/:id', validateObjectIdParam('id'), requireStepUp, userController.updateUserStatus);

module.exports = router;
