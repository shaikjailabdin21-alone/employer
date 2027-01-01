const express = require('express');
const { body } = require('express-validator');
const projectController = require('../controllers/projectController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { uploadProjectDoc } = require('../middleware/uploadMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', projectController.listProjects);

// Self-service project creation from "My Projects" (must be mounted before /:id)
router.post(
  '/my',
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Project name is required (2–120 characters).'),
    body('purpose').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }).withMessage('Purpose cannot exceed 1000 characters.'),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters.'),
    body('projectRole').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Role cannot exceed 100 characters.'),
    body('role').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Role cannot exceed 100 characters.'),
  ],
  handleValidation,
  projectController.createMyProject
);

router.get('/:id', validateObjectIdParam('id'), projectController.getProjectById);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Project name is required.'),
    body('code').trim().isLength({ min: 2, max: 30 }).withMessage('Project code is required.'),
  ],
  handleValidation,
  projectController.createProject
);

router.patch('/:id', requireRoles(ROLES.ADMIN), validateObjectIdParam('id'), projectController.updateProject);

router.post(
  '/:id/members',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  [body('employeeId').isMongoId().withMessage('Valid employee ID is required.')],
  handleValidation,
  projectController.addProjectMember
);

router.delete(
  '/:id/members/:employeeId',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  validateObjectIdParam('employeeId'),
  projectController.removeProjectMember
);

router.post(
  '/:id/documents',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  uploadProjectDoc.single('document'),
  projectController.uploadDocument
);

router.get(
  '/:id/documents/:docId/download',
  validateObjectIdParam('id'),
  validateObjectIdParam('docId'),
  projectController.downloadDocument
);

router.delete(
  '/:id/documents/:docId',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('id'),
  validateObjectIdParam('docId'),
  requireStepUp,
  projectController.deleteDocument
);

module.exports = router;
