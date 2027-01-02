const express = require('express');
const { body } = require('express-validator');
const taskController = require('../controllers/taskController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requirePermissions } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(requireAuth);

// Self-service (all roles can view & update their own assigned tasks/submissions/duties)
router.get('/my', taskController.getMyTasks);

// Company-wide task monitoring & management
router.get('/', requirePermissions('tasks:read_all'), taskController.listTasks);
router.post(
  '/',
  requirePermissions('tasks:manage'),
  [
    body('title').trim().isLength({ min: 2, max: 140 }).withMessage('Task title is required.'),
    body('assignedToEmployeeId').isMongoId().withMessage('Assigned employee is required.'),
  ],
  handleValidation,
  taskController.createTask
);
router.patch('/:id', validateObjectIdParam('id'), taskController.updateTask);
router.delete('/:id', requirePermissions('tasks:manage'), validateObjectIdParam('id'), taskController.deleteTask);

module.exports = router;
