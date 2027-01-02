const express = require('express');
const { body } = require('express-validator');
const departmentController = require('../controllers/departmentController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', requireRoles(ROLES.ADMIN, ROLES.CEO, ROLES.COO, ROLES.HR, ROLES.TEAM_LEADER), departmentController.listDepartments);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  requireStepUp,
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Department name is required.'),
    body('code').trim().isLength({ min: 2, max: 20 }).withMessage('Department code is required.'),
  ],
  handleValidation,
  departmentController.createDepartment
);

router.patch(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  requireStepUp,
  departmentController.updateDepartment
);

module.exports = router;
