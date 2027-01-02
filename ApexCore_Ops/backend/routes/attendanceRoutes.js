const express = require('express');
const { body } = require('express-validator');
const attendanceController = require('../controllers/attendanceController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requirePermissions } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(requireAuth);

// Self-service (all authenticated roles)
router.get('/my', attendanceController.getMyAttendance);
router.post('/check-in', attendanceController.checkIn);
router.post('/check-out', attendanceController.checkOut);

// Company-wide read & management
router.get('/', requirePermissions('attendance:read_all'), attendanceController.listAttendance);
router.post(
  '/',
  requirePermissions('attendance:manage'),
  [
    body('employeeId').isMongoId().withMessage('Valid employee ID is required.'),
    body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must use YYYY-MM-DD format.'),
  ],
  handleValidation,
  attendanceController.upsertAttendance
);
router.patch(
  '/:id',
  requirePermissions('attendance:manage'),
  validateObjectIdParam('id'),
  attendanceController.updateAttendanceById
);

module.exports = router;
