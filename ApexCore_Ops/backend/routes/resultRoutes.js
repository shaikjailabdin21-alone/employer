const express = require('express');
const { body } = require('express-validator');
const resultController = require('../controllers/resultController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth);

router.get('/', resultController.listResults);
router.get('/export', requireRoles(ROLES.ADMIN, ROLES.CEO, ROLES.COO, ROLES.HR), resultController.exportResultsCsv);
router.get(
  '/employee/:employeeId/profile',
  validateObjectIdParam('employeeId'),
  resultController.getEmployeeAssessmentProfile
);

router.patch(
  '/employee/:employeeId/assessment-profile',
  requireRoles(ROLES.ADMIN),
  validateObjectIdParam('employeeId'),
  resultController.updateEmployeeAssessmentProfile
);

router.post(
  '/select-subjects',
  [
    body('testId').isMongoId().withMessage('Valid test ID is required.'),
    body('selectedSubjects').isArray({ min: 1 }).withMessage('Select at least one subject.'),
  ],
  handleValidation,
  resultController.selectSubjects
);

router.post(
  '/marks',
  requireRoles(ROLES.ADMIN),
  [
    body('testId').isMongoId().withMessage('Valid test ID is required.'),
    body('employeeId').isMongoId().withMessage('Valid employee ID is required.'),
    body('subjectScores').isArray({ min: 1 }).withMessage('At least one subject score is required.'),
  ],
  handleValidation,
  resultController.upsertMarks
);

module.exports = router;
