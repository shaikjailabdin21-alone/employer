const Department = require('../models/Department');
const Employee = require('../models/Employee');
const Team = require('../models/Team');
const { logAudit } = require('../services/auditService');
const { INACTIVE_EMPLOYMENT_STATUSES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listDepartments = asyncHandler(async (req, res) => {
  const { includeArchived } = req.query;
  const filter = includeArchived === 'true' ? {} : { status: 'active' };
  const departments = await Department.find(filter)
    .populate('head', 'fullName employeeId designation')
    .sort({ name: 1 })
    .lean();

  const [empCounts, teamCounts] = await Promise.all([
    Employee.aggregate([
      { $match: { employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]),
    Team.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$department', count: { $sum: 1 } } }]),
  ]);

  const empMap = new Map(empCounts.map((c) => [String(c._id), c.count]));
  const teamMap = new Map(teamCounts.map((c) => [String(c._id), c.count]));

  const data = departments.map((d) => ({
    ...d,
    activeEmployeeCount: empMap.get(String(d._id)) || 0,
    activeTeamCount: teamMap.get(String(d._id)) || 0,
  }));

  return sendSuccess(res, { data: { departments: data } });
});

const createDepartment = asyncHandler(async (req, res) => {
  const { name, code, description = '', headId = null } = req.body;
  const department = await Department.create({
    name: String(name).trim(),
    code: String(code).trim().toUpperCase(),
    description: String(description || '').trim(),
    head: headId || null,
    createdBy: req.user._id,
  });

  await logAudit({
    actor: req.user,
    action: 'DEPARTMENT_CREATED',
    resourceType: 'Department',
    resourceId: String(department._id),
    description: `Created department ${department.name} (${department.code}).`,
    after: { name: department.name, code: department.code },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Department created successfully.',
    data: { department },
  });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new AppError('Department not found.', 404, 'NOT_FOUND');

  const before = { name: department.name, code: department.code, status: department.status };
  const { name, code, description, headId, status } = req.body;

  if (name !== undefined) department.name = String(name).trim();
  if (code !== undefined) department.code = String(code).trim().toUpperCase();
  if (description !== undefined) department.description = String(description).trim();
  if (headId !== undefined) department.head = headId || null;
  if (status && ['active', 'archived'].includes(status)) department.status = status;
  department.updatedBy = req.user._id;
  await department.save();

  await logAudit({
    actor: req.user,
    action: 'DEPARTMENT_UPDATED',
    resourceType: 'Department',
    resourceId: String(department._id),
    description: `Updated department ${department.name}.`,
    before,
    after: { name: department.name, code: department.code, status: department.status },
    req,
  });

  return sendSuccess(res, { message: 'Department updated successfully.', data: { department } });
});

module.exports = { listDepartments, createDepartment, updateDepartment };
