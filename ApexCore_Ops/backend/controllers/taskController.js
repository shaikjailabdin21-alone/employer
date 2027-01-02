const Task = require('../models/Task');
const Employee = require('../models/Employee');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { hasPermission } = require('../utils/permissions');
const { TASK_CATEGORIES, TASK_STATUSES, TASK_PRIORITIES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

function normalizeSafeUrl(raw, label) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new AppError(`${label} must start with http:// or https://.`, 400, 'INVALID_URL');
    }
    return value;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(`Please provide a valid ${label}.`, 400, 'INVALID_URL');
  }
}

const getMyTasks = asyncHandler(async (req, res) => {
  const { category, status } = req.query;
  const filter = { assignedToUser: req.user._id };
  if (category && TASK_CATEGORIES.includes(category)) filter.category = category;
  if (status && TASK_STATUSES.includes(status)) filter.status = status;

  const tasks = await Task.find(filter)
    .populate('project', 'name code')
    .populate('department', 'name code')
    .populate('createdBy', 'name role')
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();

  return sendSuccess(res, { data: { tasks } });
});

const listTasks = asyncHandler(async (req, res) => {
  const { category, status, priority, departmentId, employeeId } = req.query;
  const filter = {};
  if (category && TASK_CATEGORIES.includes(category)) filter.category = category;
  if (status && TASK_STATUSES.includes(status)) filter.status = status;
  if (priority && TASK_PRIORITIES.includes(priority)) filter.priority = priority;
  if (departmentId) filter.department = departmentId;
  if (employeeId) filter.assignedTo = employeeId;

  const tasks = await Task.find(filter)
    .populate('assignedTo', 'fullName employeeId designation department')
    .populate('project', 'name code')
    .populate('department', 'name code')
    .populate('createdBy', 'name role')
    .sort({ createdAt: -1 })
    .limit(300)
    .lean();

  return sendSuccess(res, { data: { tasks } });
});

const createTask = asyncHandler(async (req, res) => {
  const {
    title,
    description = '',
    category = 'general',
    priority = 'medium',
    assignedToEmployeeId,
    projectId = null,
    dueDate = null,
  } = req.body;

  const assignee = await Employee.findById(assignedToEmployeeId).lean();
  if (!assignee) {
    throw new AppError('Assigned employee not found.', 404, 'EMPLOYEE_NOT_FOUND');
  }

  let parsedDue = null;
  if (dueDate) {
    const d = new Date(dueDate);
    if (Number.isNaN(d.getTime())) throw new AppError('Due date must be valid.', 400, 'INVALID_DATE');
    parsedDue = d;
  }

  const task = await Task.create({
    title: String(title).trim(),
    description: String(description || '').trim(),
    category: TASK_CATEGORIES.includes(category) ? category : 'general',
    priority: TASK_PRIORITIES.includes(priority) ? priority : 'medium',
    assignedTo: assignee._id,
    assignedToUser: assignee.user,
    department: assignee.department || null,
    project: projectId || null,
    dueDate: parsedDue,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  await createNotification({
    recipientId: assignee.user,
    category: 'task',
    title: 'New Task Assigned',
    message: `You were assigned "${task.title}" (${task.category}).`,
    targetType: 'Task',
    targetId: String(task._id),
    link: '/my-tasks',
  });

  await logAudit({
    actor: req.user,
    action: 'TASK_CREATED',
    resourceType: 'Task',
    resourceId: String(task._id),
    description: `Assigned task "${task.title}" to ${assignee.employeeId} (${assignee.fullName}).`,
    after: { title: task.title, category: task.category, assignee: assignee.employeeId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created and assignee notified.',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404, 'NOT_FOUND');

  const isManager = hasPermission(req.user.role, 'tasks:manage');
  const isAssignee = String(task.assignedToUser) === String(req.user._id);

  if (!isManager && !isAssignee) {
    throw new AppError('You can only update your own assigned tasks.', 403, 'FORBIDDEN');
  }

  const before = { status: task.status, progress: task.progress, title: task.title };

  // Assignees may update status, progress, submissionUrl, submissionNotes
  if (req.body.status && TASK_STATUSES.includes(req.body.status)) {
    task.status = req.body.status;
    if (req.body.status === 'submitted' && !task.submittedAt) task.submittedAt = new Date();
    if (req.body.status === 'completed') {
      task.completedAt = new Date();
      task.progress = 100;
    } else if (req.body.status !== 'completed') {
      task.completedAt = null;
    }
  }
  if (req.body.progress !== undefined && req.body.progress !== '') {
    const p = Number(req.body.progress);
    if (!Number.isFinite(p)) throw new AppError('Progress must be a number (0–100).', 400, 'INVALID_PROGRESS');
    task.progress = Math.min(Math.max(p, 0), 100);
  }
  if (req.body.submissionUrl !== undefined) {
    task.submissionUrl = normalizeSafeUrl(req.body.submissionUrl, 'Submission URL');
  }
  if (req.body.submissionNotes !== undefined) {
    task.submissionNotes = String(req.body.submissionNotes || '').trim().slice(0, 1500);
  }

  // Only managers (Admin / COO) may edit assignment metadata
  if (isManager) {
    if (req.body.title !== undefined) task.title = String(req.body.title).trim();
    if (req.body.description !== undefined) task.description = String(req.body.description).trim();
    if (req.body.category && TASK_CATEGORIES.includes(req.body.category)) task.category = req.body.category;
    if (req.body.priority && TASK_PRIORITIES.includes(req.body.priority)) task.priority = req.body.priority;
    if (req.body.dueDate !== undefined) {
      if (!req.body.dueDate) {
        task.dueDate = null;
      } else {
        const d = new Date(req.body.dueDate);
        if (Number.isNaN(d.getTime())) throw new AppError('Due date must be valid.', 400, 'INVALID_DATE');
        task.dueDate = d;
      }
    }
  }

  task.updatedBy = req.user._id;
  await task.save();

  await logAudit({
    actor: req.user,
    action: 'TASK_UPDATED',
    resourceType: 'Task',
    resourceId: String(task._id),
    description: `Updated task "${task.title}" (${before.status} → ${task.status}).`,
    before,
    after: { status: task.status, progress: task.progress, title: task.title },
    req,
  });

  return sendSuccess(res, {
    message: 'Task updated successfully.',
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404, 'NOT_FOUND');

  const title = task.title;
  await Task.deleteOne({ _id: task._id });

  await logAudit({
    actor: req.user,
    action: 'TASK_DELETED',
    resourceType: 'Task',
    resourceId: String(task._id),
    description: `Deleted task "${title}".`,
    req,
  });

  return sendSuccess(res, { message: 'Task deleted.' });
});

module.exports = { getMyTasks, listTasks, createTask, updateTask, deleteTask };
