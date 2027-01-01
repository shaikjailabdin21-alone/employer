const express = require('express');
const { body } = require('express-validator');
const teamController = require('../controllers/teamController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', teamController.listTeams);
router.get('/:id', validateObjectIdParam('id'), teamController.getTeamById);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  requireStepUp,
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Team name is required.'),
    body('code').trim().isLength({ min: 2, max: 20 }).withMessage('Team code is required.'),
    body('departmentId').isMongoId().withMessage('Valid department is required.'),
  ],
  handleValidation,
  teamController.createTeam
);

router.patch(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  requireStepUp,
  teamController.updateTeam
);

router.post(
  '/:id/members',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  [body('employeeId').isMongoId().withMessage('Valid employee ID is required.')],
  handleValidation,
  teamController.assignTeamMember
);

router.delete(
  '/:id/members/:employeeId',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  validateObjectIdParam('employeeId'),
  teamController.removeTeamMember
);

module.exports = router;
