const express = require('express');
const { body } = require('express-validator');
const employeeController = require('../controllers/employeeController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles, requirePermissions } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

// Role-specific live MongoDB analytics dashboard
router.get('/dashboard-stats', employeeController.getDashboardStats);

// Executive leadership directory (CEO, COO, Admin)
router.get('/leadership', requirePermissions('leadership:read'), employeeController.getLeadership);

// Self-service profile
router.get('/me', employeeController.getMyProfile);
router.patch('/me', employeeController.updateMyProfile);

// Admin registration approval queue
router.get('/registrations', requireRoles(ROLES.ADMIN), employeeController.getRegistrations);
router.post(
  '/registrations/:userId/approve',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('userId'),
  requireStepUp,
  [
    body('employeeId').trim().isLength({ min: 2, max: 32 }).withMessage('Employee ID is required.'),
    body('departmentId').isMongoId().withMessage('Valid department is required.'),
    body('designation').trim().notEmpty().withMessage('Designation is required.'),
    body('joiningDate').isISO8601().withMessage('Valid joining date is required.'),
  ],
  handleValidation,
  employeeController.approveRegistration
);
router.post(
  '/registrations/:userId/reject',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('userId'),
  requireStepUp,
  employeeController.rejectRegistration
);

// Directory & CRUD
router.get('/', requireRoles(ROLES.ADMIN, ROLES.CEO, ROLES.COO, ROLES.HR, ROLES.TEAM_LEADER), employeeController.listEmployees);
router.get('/:id', validateObjectIdParam('id'), employeeController.getEmployeeById);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  requireStepUp,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('username').trim().isLength({ min: 3, max: 40 }).withMessage('Username is required.'),
    body('employeeId').trim().isLength({ min: 2, max: 32 }).withMessage('Employee ID is required.'),
    body('departmentId').isMongoId().withMessage('Department is required.'),
    body('designation').trim().notEmpty().withMessage('Designation is required.'),
    body('joiningDate').isISO8601().withMessage('Joining date is required.'),
  ],
  handleValidation,
  employeeController.createEmployee
);

router.patch(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  requireStepUp,
  employeeController.updateEmployee
);

module.exports = router;
