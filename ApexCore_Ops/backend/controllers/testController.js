const Test = require('../models/Test');
const Employee = require('../models/Employee');
const { notifyUsers } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { ROLES, INACTIVE_EMPLOYMENT_STATUSES } = require('../utils/constants');
const { isSelfOnlyRole } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listTests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  if (isSelfOnlyRole(req.user.role)) {
    filter.status = { $in: ['published', 'completed'] };
    if (req.employee) {
      filter.$or = [
        { assignedDepartments: { $size: 0 }, assignedTeams: { $size: 0 } },
        { assignedDepartments: req.employee.department },
        ...(req.employee.primaryTeam ? [{ assignedTeams: req.employee.primaryTeam }] : []),
      ];
    }
  } else if (req.user.role === ROLES.TEAM_LEADER) {
    filter.status = { $in: ['published', 'completed'] };
  }

  const tests = await Test.find(filter)
    .populate('assignedDepartments', 'name code')
    .populate('assignedTeams', 'name code')
    .sort({ year: -1, weekNumber: -1, testDate: -1 })
    .lean();

  return sendSuccess(res, { data: { tests } });
});

const getTestById = asyncHandler(async (req, res) => {
  const test = await Test.findById(req.params.id)
    .populate('assignedDepartments', 'name code')
    .populate('assignedTeams', 'name code')
    .lean();
  if (!test) throw new AppError('Test not found.', 404, 'NOT_FOUND');

  if (isSelfOnlyRole(req.user.role) && !['published', 'completed'].includes(test.status)) {
    throw new AppError('This test is not published.', 403, 'FORBIDDEN');
  }
  return sendSuccess(res, { data: { test } });
});

const createTest = asyncHandler(async (req, res) => {
  const {
    title,
    code,
    weekNumber,
    year,
    testDate,
    description = '',
    subjects = [],
    allowCustomOtherSubject = true,
    assignedDepartments = [],
    assignedTeams = [],
    status = 'draft',
  } = req.body;

  const formattedSubjects = subjects.map((s) => ({
    name: String(s.name).trim(),
    isEditableOther: Boolean(s.isEditableOther || String(s.name).toLowerCase() === 'other'),
    topics: Array.isArray(s.topics) ? s.topics.map((t) => String(t).trim()).filter(Boolean) : [],
    maxMarks: Number(s.maxMarks) || 100,
    passingMarks: Number(s.passingMarks) || 40,
  }));

  const test = await Test.create({
    title: String(title).trim(),
    code: String(code).trim().toUpperCase(),
    weekNumber: Number(weekNumber),
    year: Number(year) || new Date().getFullYear(),
    testDate: new Date(testDate),
    description: String(description).trim(),
    subjects: formattedSubjects,
    allowCustomOtherSubject: Boolean(allowCustomOtherSubject),
    assignedDepartments,
    assignedTeams,
    status,
    publishedAt: status === 'published' ? new Date() : null,
    createdBy: req.user._id,
  });

  if (status === 'published') {
    const empFilter = { employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } };
    if (assignedDepartments.length > 0 || assignedTeams.length > 0) {
      empFilter.$or = [];
      if (assignedDepartments.length > 0) empFilter.$or.push({ department: { $in: assignedDepartments } });
      if (assignedTeams.length > 0) empFilter.$or.push({ primaryTeam: { $in: assignedTeams } });
    }
    const targetEmps = await Employee.find(empFilter).select('user').lean();
    await notifyUsers(
      targetEmps.map((e) => e.user),
      {
        category: 'test',
        title: `New Weekly Test: ${test.title}`,
        message: `Week ${test.weekNumber} assessment (${test.code}) is now published. Select your subjects.`,
        targetType: 'test',
        targetId: String(test._id),
        link: '/employee/results',
      }
    );
  }

  await logAudit({
    actor: req.user,
    action: 'TEST_CREATED',
    resourceType: 'Test',
    resourceId: String(test._id),
    description: `Created test ${test.title} (${test.code}) with ${formattedSubjects.length} subject(s).`,
    after: { code: test.code, weekNumber: test.weekNumber, status: test.status },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Weekly test created successfully.', data: { test } });
});

const updateTest = asyncHandler(async (req, res) => {
  const test = await Test.findById(req.params.id);
  if (!test) throw new AppError('Test not found.', 404, 'NOT_FOUND');

  const wasDraft = test.status === 'draft';
  const {
    title,
    weekNumber,
    year,
    testDate,
    description,
    subjects,
    allowCustomOtherSubject,
    assignedDepartments,
    assignedTeams,
    status,
  } = req.body;

  if (title !== undefined) test.title = String(title).trim();
  if (weekNumber !== undefined) test.weekNumber = Number(weekNumber);
  if (year !== undefined) test.year = Number(year);
  if (testDate) test.testDate = new Date(testDate);
  if (description !== undefined) test.description = String(description).trim();
  if (allowCustomOtherSubject !== undefined) test.allowCustomOtherSubject = Boolean(allowCustomOtherSubject);
  if (Array.isArray(assignedDepartments)) test.assignedDepartments = assignedDepartments;
  if (Array.isArray(assignedTeams)) test.assignedTeams = assignedTeams;
  if (Array.isArray(subjects) && subjects.length > 0) {
    test.subjects = subjects.map((s) => ({
      ...(s._id ? { _id: s._id } : {}),
      name: String(s.name).trim(),
      isEditableOther: Boolean(s.isEditableOther || String(s.name).toLowerCase() === 'other'),
      topics: Array.isArray(s.topics) ? s.topics.map((t) => String(t).trim()).filter(Boolean) : [],
      maxMarks: Number(s.maxMarks) || 100,
      passingMarks: Number(s.passingMarks) || 40,
    }));
  }
  if (status) {
    test.status = status;
    if (status === 'published' && !test.publishedAt) test.publishedAt = new Date();
  }

  test.updatedBy = req.user._id;
  await test.save();

  if (wasDraft && test.status === 'published') {
    const empFilter = { employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } };
    if (test.assignedDepartments.length > 0 || test.assignedTeams.length > 0) {
      empFilter.$or = [];
      if (test.assignedDepartments.length > 0) empFilter.$or.push({ department: { $in: test.assignedDepartments } });
      if (test.assignedTeams.length > 0) empFilter.$or.push({ primaryTeam: { $in: test.assignedTeams } });
    }
    const targetEmps = await Employee.find(empFilter).select('user').lean();
    await notifyUsers(
      targetEmps.map((e) => e.user),
      {
        category: 'test',
        title: `New Weekly Test: ${test.title}`,
        message: `Week ${test.weekNumber} assessment (${test.code}) is now published.`,
        targetType: 'test',
        targetId: String(test._id),
        link: '/employee/results',
      }
    );
  }

  await logAudit({
    actor: req.user,
    action: 'TEST_UPDATED',
    resourceType: 'Test',
    resourceId: String(test._id),
    description: `Updated test ${test.code} (status: ${test.status}).`,
    req,
  });

  return sendSuccess(res, { message: 'Weekly test updated successfully.', data: { test } });
});

module.exports = { listTests, getTestById, createTest, updateTest };
