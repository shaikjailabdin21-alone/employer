const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Team = require('../models/Team');
const Project = require('../models/Project');
const ProjectMembership = require('../models/ProjectMembership');
const Test = require('../models/Test');
const Result = require('../models/Result');
const Policy = require('../models/Policy');
const PolicyAcknowledgement = require('../models/PolicyAcknowledgement');
const Request = require('../models/Request');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const Backup = require('../models/Backup');
const Certificate = require('../models/Certificate');
const Attendance = require('../models/Attendance');
const Task = require('../models/Task');
const { createTemporaryPasswordBundle } = require('../services/passwordService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const {
  APPROVAL_STATUSES,
  ACCOUNT_STATUSES,
  EMPLOYMENT_STATUSES,
  INACTIVE_EMPLOYMENT_STATUSES,
  ROLES,
  ALL_ROLES,
} = require('../utils/constants');
const { isCompanyWideReader, isSelfOnlyRole, getRoleLabel } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

async function detachEmployeeFromTeamAndProjects({ employee, reason, actorId }) {
  const now = new Date();
  // Detach from primary team & preserve history
  if (employee.primaryTeam) {
    const team = await Team.findById(employee.primaryTeam);
    if (team) {
      const wasLeader = team.teamLeader && String(team.teamLeader) === String(employee._id);
      team.members = (team.members || []).filter((m) => String(m) !== String(employee._id));
      team.historicalMembers.push({
        employee: employee._id,
        roleInTeam: wasLeader ? 'leader' : 'member',
        joinedAt: employee.joiningDate || now,
        leftAt: now,
        reason,
      });
      if (wasLeader) {
        team.formerLeaders.push({
          employee: employee._id,
          startedAt: team.teamLeaderAssignedAt || now,
          endedAt: now,
          reason,
        });
        team.teamLeader = null;
        team.teamLeaderAssignedAt = null;
      }
      await team.save();
    }
    employee.teamHistory.push({
      team: employee.primaryTeam,
      teamName: team?.name || 'Former Team',
      roleInTeam: 'member',
      joinedAt: employee.joiningDate || now,
      leftAt: now,
      reason,
    });
    employee.primaryTeam = null;
  }

  // Also ensure employee is not left as teamLeader on ANY team
  const ledTeams = await Team.find({ teamLeader: employee._id });
  for (const t of ledTeams) {
    t.formerLeaders.push({
      employee: employee._id,
      startedAt: t.teamLeaderAssignedAt || now,
      endedAt: now,
      reason,
    });
    t.teamLeader = null;
    t.teamLeaderAssignedAt = null;
    t.members = (t.members || []).filter((m) => String(m) !== String(employee._id));
    await t.save();
  }

  // Mark active ProjectMemberships as former (preserving historical rows!)
  await ProjectMembership.updateMany(
    { employee: employee._id, status: 'active' },
    { $set: { status: 'former', leftAt: now, removedBy: actorId, removalReason: reason } }
  );
}

const getRegistrations = asyncHandler(async (req, res) => {
  const { status = 'pending' } = req.query;
  const filter = {};
  if (status === 'all') {
    filter.approvalStatus = { $in: [APPROVAL_STATUSES.PENDING, APPROVAL_STATUSES.REJECTED] };
  } else {
    filter.approvalStatus = status;
  }

  const registrations = await User.find(filter)
    .select('-passwordHash -refreshTokenHash -stepUpPasswordHash')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { data: { registrations } });
});

const approveRegistration = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { employeeId, departmentId, designation, joiningDate, teamId, phone = '', role = ROLES.EMPLOYEE } = req.body;

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError('Registration user not found.', 404, 'NOT_FOUND');
  if (user.approvalStatus === APPROVAL_STATUSES.APPROVED) {
    throw new AppError('This registration has already been approved.', 409, 'ALREADY_APPROVED');
  }

  const normalizedEmpId = String(employeeId).trim().toUpperCase();
  const duplicateEmpId = await Employee.findOne({ employeeId: normalizedEmpId });
  if (duplicateEmpId) {
    throw new AppError(`Employee ID "${normalizedEmpId}" is already in use.`, 409, 'DUPLICATE_EMPLOYEE_ID');
  }

  const department = await Department.findById(departmentId);
  if (!department) throw new AppError('Selected department not found.', 404, 'DEPARTMENT_NOT_FOUND');

  let team = null;
  if (teamId) {
    team = await Team.findOne({ _id: teamId, status: 'active' });
    if (!team) throw new AppError('Selected active team not found.', 404, 'TEAM_NOT_FOUND');
  }

  const assignedRole = ALL_ROLES.includes(role) ? role : ROLES.EMPLOYEE;

  // Create Employee record linked via internal MongoDB ObjectId user._id
  const employee = await Employee.create({
    user: user._id,
    employeeId: normalizedEmpId,
    fullName: user.name,
    email: user.email,
    phone: String(phone || '').trim(),
    department: department._id,
    designation: String(designation).trim(),
    joiningDate: new Date(joiningDate),
    employmentStatus: EMPLOYMENT_STATUSES.ACTIVE,
    primaryTeam: team ? team._id : null,
    teamHistory: team
      ? [{ team: team._id, teamName: team.name, roleInTeam: assignedRole === ROLES.TEAM_LEADER ? 'leader' : 'member', joinedAt: new Date(joiningDate) }]
      : [],
    createdBy: req.user._id,
  });

  if (team) {
    if (!team.members.some((m) => String(m) === String(employee._id))) {
      team.members.push(employee._id);
    }
    if (assignedRole === ROLES.TEAM_LEADER && !team.teamLeader) {
      team.teamLeader = employee._id;
      team.teamLeaderAssignedAt = new Date();
    }
    await team.save();
  }

  // IMPORTANT: Preserve the original self-registered passwordHash completely untouched!
  const beforeUser = { approvalStatus: user.approvalStatus, isApproved: user.isApproved, role: user.role };
  user.approvalStatus = APPROVAL_STATUSES.APPROVED;
  user.isApproved = true;
  user.isActive = true;
  user.accountStatus = ACCOUNT_STATUSES.ACTIVE;
  user.approvedBy = req.user._id;
  user.approvedAt = new Date();
  user.role = assignedRole;
  user.rejectionReason = '';
  await user.save();

  await createNotification({
    recipientId: user._id,
    category: 'registration',
    title: 'Account Approved',
    message: `Welcome to FULLNESS LABS RECORDS! Your Employee ID is ${normalizedEmpId}.`,
    targetType: 'employee',
    targetId: String(employee._id),
    link: '/profile',
  });

  await logAudit({
    actor: req.user,
    action: 'REGISTRATION_APPROVED',
    resourceType: 'Employee',
    resourceId: String(employee._id),
    description: `Approved registration for ${user.email} and assigned Employee ID ${normalizedEmpId}. Original password preserved.`,
    before: beforeUser,
    after: {
      userId: String(user._id),
      employeeId: normalizedEmpId,
      department: department.name,
      designation: employee.designation,
      team: team?.name || null,
      role: assignedRole,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration approved and employee profile created. Original self-registered password preserved.',
    data: { employee, user: user.toJSON() },
  });
});

const rejectRegistration = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { reason = '' } = req.body;

  const user = await User.findById(userId);
  if (!user) throw new AppError('Registration user not found.', 404, 'NOT_FOUND');
  if (user.approvalStatus === APPROVAL_STATUSES.APPROVED) {
    throw new AppError('Cannot reject an already approved account.', 409, 'ALREADY_APPROVED');
  }

  user.approvalStatus = APPROVAL_STATUSES.REJECTED;
  user.isApproved = false;
  user.accountStatus = ACCOUNT_STATUSES.REJECTED;
  user.rejectionReason = String(reason || '').trim();
  await user.save();

  await logAudit({
    actor: req.user,
    action: 'REGISTRATION_REJECTED',
    resourceType: 'User',
    resourceId: String(user._id),
    description: `Rejected registration for ${user.email}.`,
    after: { approvalStatus: 'rejected', reason: user.rejectionReason },
    req,
  });

  return sendSuccess(res, { message: 'Registration rejected.', data: { user: user.toJSON() } });
});

const listEmployees = asyncHandler(async (req, res) => {
  const { view = 'current', department, team, status, search } = req.query;
  const filter = {};

  if (req.user.role === ROLES.TEAM_LEADER) {
    // Team Leader can ONLY view members of their assigned primary team(s)
    if (!req.employee) {
      return sendSuccess(res, { data: { employees: [] } });
    }
    const ledTeams = await Team.find({ teamLeader: req.employee._id, status: 'active' }).select('_id members').lean();
    const teamIds = ledTeams.map((t) => t._id);
    if (req.employee.primaryTeam) teamIds.push(req.employee.primaryTeam);
    const memberIds = ledTeams.flatMap((t) => t.members || []);
    filter.$or = [
      { primaryTeam: { $in: teamIds } },
      { _id: { $in: [...memberIds, req.employee._id] } },
    ];
  } else if (isSelfOnlyRole(req.user.role)) {
    throw new AppError('You cannot access company-wide employee records.', 403, 'FORBIDDEN');
  }

  if (view === 'current') {
    filter.employmentStatus = { $nin: INACTIVE_EMPLOYMENT_STATUSES };
  } else if (view === 'former') {
    filter.employmentStatus = { $in: INACTIVE_EMPLOYMENT_STATUSES };
  }

  if (status) filter.employmentStatus = status;
  if (department) filter.department = department;
  if (team) filter.primaryTeam = team;

  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    const searchClause = [
      { fullName: regex },
      { employeeId: regex },
      { email: regex },
      { designation: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchClause }];
      delete filter.$or;
    } else {
      filter.$or = searchClause;
    }
  }

  const empQuery = Employee.find(filter)
    .populate('user', 'name email username role isActive isOwner accountStatus lastLoginAt mustChangePassword')
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .sort({ createdAt: -1 });

  // Protect private/confidential fields from Team Leaders
  if (req.user.role === ROLES.TEAM_LEADER) {
    empQuery.select('user employeeId fullName email designation department primaryTeam joiningDate employmentStatus skills');
  }

  const employees = await empQuery.lean();

  return sendSuccess(res, { data: { employees } });
});

const getMyProfile = asyncHandler(async (req, res) => {
  const employee = await Employee.findOne({ user: req.user._id })
    .populate('department', 'name code description')
    .populate('primaryTeam', 'name code description')
    .populate('teamHistory.team', 'name code')
    .lean();

  return sendSuccess(res, {
    data: {
      user: req.user.toJSON(),
      employee: employee || null,
    },
  });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const employee = await Employee.findOne({ user: req.user._id });
  if (!employee) {
    throw new AppError('No employee profile is linked to this account yet.', 404, 'EMPLOYEE_NOT_FOUND');
  }

  const { phone, address, emergencyContact, skills } = req.body;
  if (phone !== undefined) employee.phone = String(phone).trim();
  if (address !== undefined) employee.address = String(address).trim();
  if (emergencyContact && typeof emergencyContact === 'object') {
    employee.emergencyContact = {
      name: String(emergencyContact.name || '').trim(),
      relation: String(emergencyContact.relation || '').trim(),
      phone: String(emergencyContact.phone || '').trim(),
    };
  }
  if (Array.isArray(skills)) {
    employee.skills = skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 20);
  }
  employee.updatedBy = req.user._id;
  await employee.save();

  return sendSuccess(res, {
    message: 'Profile updated successfully.',
    data: { employee },
  });
});

const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id)
    .populate('user', 'name email username role isActive isOwner accountStatus lastLoginAt')
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code teamLeader')
    .populate('teamHistory.team', 'name code')
    .lean();

  if (!employee) throw new AppError('Employee not found.', 404, 'NOT_FOUND');

  if (isSelfOnlyRole(req.user.role) && String(employee.user?._id) !== String(req.user._id)) {
    throw new AppError('You are not authorized to view another employee record.', 403, 'FORBIDDEN');
  }

  if (req.user.role === ROLES.TEAM_LEADER) {
    const isSelf = req.employee && String(employee._id) === String(req.employee._id);
    const sameTeam =
      req.employee?.primaryTeam &&
      employee.primaryTeam &&
      String(req.employee.primaryTeam) === String(employee.primaryTeam._id);
    const isLedByCaller =
      req.employee && employee.primaryTeam?.teamLeader && String(employee.primaryTeam.teamLeader) === String(req.employee._id);
    if (!isSelf && !sameTeam && !isLedByCaller) {
      throw new AppError('You can only view members of your assigned team.', 403, 'FORBIDDEN');
    }
    if (!isSelf) {
      delete employee.phone;
      delete employee.address;
      delete employee.emergencyContact;
      delete employee.notes;
      delete employee.academyStartupInterest;
      delete employee.visitJoiningSchedule;
    }
  }

  const memberships = await ProjectMembership.find({ employee: employee._id })
    .populate('project', 'name code status progress dueDate')
    .sort({ joinedAt: -1 })
    .lean();

  return sendSuccess(res, { data: { employee, projectMemberships: memberships } });
});

const createEmployee = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    username,
    role = ROLES.EMPLOYEE,
    employeeId,
    departmentId,
    designation,
    joiningDate,
    teamId,
    phone = '',
    address = '',
    skills = [],
  } = req.body;

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedUsername = String(username).trim().toLowerCase();
  const normalizedEmpId = String(employeeId).trim().toUpperCase();

  const [dupUser, dupEmp, dept] = await Promise.all([
    User.findOne({ $or: [{ email: normalizedEmail }, { username: normalizedUsername }] }),
    Employee.findOne({ employeeId: normalizedEmpId }),
    Department.findById(departmentId),
  ]);

  if (dupUser) throw new AppError('Email or username already exists.', 409, 'DUPLICATE_USER');
  if (dupEmp) throw new AppError(`Employee ID "${normalizedEmpId}" already exists.`, 409, 'DUPLICATE_EMPLOYEE_ID');
  if (!dept) throw new AppError('Department not found.', 404, 'DEPARTMENT_NOT_FOUND');

  let team = null;
  if (teamId) {
    team = await Team.findOne({ _id: teamId, status: 'active' });
    if (!team) throw new AppError('Active team not found.', 404, 'TEAM_NOT_FOUND');
  }

  const assignedRole = ALL_ROLES.includes(role) ? role : ROLES.EMPLOYEE;
  const { temporaryPassword, passwordHash } = await createTemporaryPasswordBundle();

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    username: normalizedUsername,
    passwordHash,
    role: assignedRole,
    approvalStatus: APPROVAL_STATUSES.APPROVED,
    isApproved: true,
    approvedBy: req.user._id,
    approvedAt: new Date(),
    isActive: true,
    accountStatus: ACCOUNT_STATUSES.ACTIVE,
    mustChangePassword: true,
    isTempPassword: true,
    createdBy: req.user._id,
  });

  const employee = await Employee.create({
    user: user._id,
    employeeId: normalizedEmpId,
    fullName: user.name,
    email: user.email,
    phone: String(phone).trim(),
    address: String(address).trim(),
    department: dept._id,
    designation: String(designation).trim(),
    joiningDate: new Date(joiningDate),
    employmentStatus: EMPLOYMENT_STATUSES.ACTIVE,
    primaryTeam: team ? team._id : null,
    teamHistory: team
      ? [{ team: team._id, teamName: team.name, roleInTeam: assignedRole === ROLES.TEAM_LEADER ? 'leader' : 'member', joinedAt: new Date(joiningDate) }]
      : [],
    skills: Array.isArray(skills) ? skills.map((s) => String(s).trim()).filter(Boolean) : [],
    createdBy: req.user._id,
  });

  if (team) {
    team.members.push(employee._id);
    if (assignedRole === ROLES.TEAM_LEADER && !team.teamLeader) {
      team.teamLeader = employee._id;
      team.teamLeaderAssignedAt = new Date();
    }
    await team.save();
  }

  await logAudit({
    actor: req.user,
    action: 'EMPLOYEE_CREATED',
    resourceType: 'Employee',
    resourceId: String(employee._id),
    description: `Admin created employee ${employee.employeeId} (${employee.fullName}) with temporary password.`,
    after: { employeeId: employee.employeeId, fullName: employee.fullName, role: assignedRole, department: dept.name },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Employee created. Copy the temporary password now — it will only be displayed once.',
    data: {
      employee,
      user: user.toJSON(),
      temporaryPassword,
    },
  });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new AppError('Employee not found.', 404, 'NOT_FOUND');

  const linkedUser = await User.findById(employee.user);
  const before = {
    fullName: employee.fullName,
    department: String(employee.department),
    designation: employee.designation,
    employmentStatus: employee.employmentStatus,
    primaryTeam: employee.primaryTeam ? String(employee.primaryTeam) : null,
    role: linkedUser?.role || null,
  };

  const {
    fullName,
    phone,
    departmentId,
    designation,
    joiningDate,
    employmentStatus,
    resignationDate,
    resignationReason,
    address,
    emergencyContact,
    skills,
    notes,
    role,
  } = req.body;

  const isBecomingInactive =
    employmentStatus &&
    INACTIVE_EMPLOYMENT_STATUSES.includes(employmentStatus) &&
    !INACTIVE_EMPLOYMENT_STATUSES.includes(employee.employmentStatus);

  if (isBecomingInactive && linkedUser?.isOwner) {
    throw new AppError(
      'Cannot mark the Owner / Super Admin employee as resigned or terminated.',
      400,
      'OWNER_PROTECTED'
    );
  }

  if (fullName !== undefined) {
    employee.fullName = String(fullName).trim();
    if (linkedUser) linkedUser.name = employee.fullName;
  }
  if (phone !== undefined) employee.phone = String(phone).trim();
  if (departmentId) {
    const dept = await Department.findById(departmentId);
    if (!dept) throw new AppError('Department not found.', 404, 'DEPARTMENT_NOT_FOUND');
    employee.department = dept._id;
  }
  if (designation !== undefined) employee.designation = String(designation).trim();
  if (joiningDate) employee.joiningDate = new Date(joiningDate);
  if (address !== undefined) employee.address = String(address).trim();
  if (emergencyContact) employee.emergencyContact = emergencyContact;
  if (Array.isArray(skills)) employee.skills = skills.map((s) => String(s).trim()).filter(Boolean);
  if (notes !== undefined) employee.notes = String(notes).trim();

  if (role && ALL_ROLES.includes(role) && linkedUser) {
    if (linkedUser.isOwner && role !== ROLES.ADMIN) {
      throw new AppError('Owner role cannot be downgraded.', 400, 'OWNER_ROLE_LOCKED');
    }
    if (linkedUser.role !== role) {
      linkedUser.role = role;
      if (String(linkedUser._id) !== String(req.user._id)) {
        linkedUser.sessionVersion = (linkedUser.sessionVersion || 0) + 1;
        linkedUser.refreshTokenHash = null;
      }
    }
  }

  if (employmentStatus && Object.values(EMPLOYMENT_STATUSES).includes(employmentStatus)) {
    employee.employmentStatus = employmentStatus;
  }

  if (isBecomingInactive) {
    employee.resignationDate = resignationDate ? new Date(resignationDate) : new Date();
    employee.resignationReason = String(resignationReason || `Marked as ${employmentStatus}`).trim();

    await detachEmployeeFromTeamAndProjects({
      employee,
      reason: employmentStatus,
      actorId: req.user._id,
    });

    // Automatically disable linked non-Owner account and invalidate all active sessions immediately
    if (linkedUser && !linkedUser.isOwner) {
      linkedUser.isActive = false;
      linkedUser.accountStatus = ACCOUNT_STATUSES.DISABLED;
      linkedUser.sessionVersion = (linkedUser.sessionVersion || 0) + 1;
      linkedUser.refreshTokenHash = null;
    }
  } else if (
    employmentStatus === EMPLOYMENT_STATUSES.ACTIVE &&
    INACTIVE_EMPLOYMENT_STATUSES.includes(before.employmentStatus)
  ) {
    // Rehire keeps history intact and re-enables account
    employee.resignationDate = null;
    if (linkedUser) {
      linkedUser.isActive = true;
      linkedUser.accountStatus = ACCOUNT_STATUSES.ACTIVE;
    }
  }

  employee.updatedBy = req.user._id;
  await employee.save();
  if (linkedUser) await linkedUser.save();

  await logAudit({
    actor: req.user,
    action: isBecomingInactive ? 'EMPLOYEE_RESIGNED_OR_TERMINATED' : 'EMPLOYEE_UPDATED',
    resourceType: 'Employee',
    resourceId: String(employee._id),
    description: isBecomingInactive
      ? `Employee ${employee.employeeId} marked ${employmentStatus}. Account disabled, sessions invalidated, team/leader cleared, historical records preserved.`
      : `Updated employee record ${employee.employeeId}.`,
    before,
    after: {
      fullName: employee.fullName,
      department: String(employee.department),
      designation: employee.designation,
      employmentStatus: employee.employmentStatus,
      primaryTeam: employee.primaryTeam ? String(employee.primaryTeam) : null,
      role: linkedUser?.role || null,
      accountDisabled: linkedUser ? !linkedUser.isActive : null,
    },
    req,
  });

  return sendSuccess(res, {
    message: isBecomingInactive
      ? `Employee marked as ${employmentStatus}. Linked account disabled, sessions invalidated, and historical records preserved.`
      : 'Employee record updated successfully.',
    data: { employee },
  });
});

// Executive Leadership directory (CEO, COO, Admin)
const getLeadership = asyncHandler(async (_req, res) => {
  const leadershipUsers = await User.find({
    role: { $in: [ROLES.CEO, ROLES.COO, ROLES.ADMIN, ROLES.HR, ROLES.TEAM_LEADER] },
    isActive: true,
    isApproved: true,
  })
    .select('name email username role isOwner lastLoginAt')
    .sort({ role: 1, name: 1 })
    .lean();

  const employees = await Employee.find({ user: { $in: leadershipUsers.map((u) => u._id) } })
    .select('user employeeId designation department primaryTeam joiningDate employmentStatus')
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .lean();

  const empMap = new Map(employees.map((e) => [String(e.user), e]));
  const leaders = leadershipUsers.map((u) => ({
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    roleLabel: getRoleLabel(u.role),
    isOwner: Boolean(u.isOwner),
    lastLoginAt: u.lastLoginAt || null,
    employee: empMap.get(String(u._id)) || null,
  }));

  return sendSuccess(res, { data: { leaders } });
});

// Separate role-specific real MongoDB analytics endpoint
const getDashboardStats = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  if (isCompanyWideReader(role)) {
    const [
      totalMembers,
      activeEmployees,
      formerEmployees,
      pendingRegistrations,
      departmentsCount,
      teamsCount,
      totalProjects,
      activeProjects,
      completedProjects,
      certificatesCount,
      pendingRequests,
      submittedFeedback,
      publishedTests,
      publishedPolicies,
      auditLogsCount,
      backupsCount,
      totalTasks,
      completedTasks,
      inProgressTasks,
      todayAttendancePresent,
      deptAgg,
      roleEmployeesAgg,
      projectStatusAgg,
      taskStatusAgg,
      allProjectsForRoles,
      recentCertificates,
      recentAudit,
      recentProjects,
      recentTasks,
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Employee.countDocuments({ employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } }),
      Employee.countDocuments({ employmentStatus: { $in: INACTIVE_EMPLOYMENT_STATUSES } }),
      role === ROLES.ADMIN ? User.countDocuments({ approvalStatus: 'pending' }) : 0,
      Department.countDocuments({ status: 'active' }),
      Team.countDocuments({ status: 'active' }),
      Project.countDocuments(),
      Project.countDocuments({ status: 'active' }),
      Project.countDocuments({ status: 'completed' }),
      Certificate.countDocuments(),
      role === ROLES.ADMIN ? Request.countDocuments({ status: { $in: ['pending', 'in_review'] } }) : Request.countDocuments({ requester: req.user._id, status: { $in: ['pending', 'in_review'] } }),
      role === ROLES.ADMIN ? Feedback.countDocuments({ status: 'submitted' }) : Feedback.countDocuments({ submittedBy: req.user._id }),
      Test.countDocuments({ status: 'published' }),
      Policy.countDocuments({ status: 'published' }),
      role === ROLES.ADMIN ? AuditLog.countDocuments() : 0,
      role === ROLES.ADMIN ? Backup.countDocuments() : 0,
      Task.countDocuments(),
      Task.countDocuments({ status: 'completed' }),
      Task.countDocuments({ status: { $in: ['in_progress', 'submitted'] } }),
      Attendance.countDocuments({ date: todayStr, status: { $in: ['present', 'late', 'half_day'] } }),
      Employee.aggregate([
        { $match: { employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'dept' } },
        { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
        { $project: { name: { $ifNull: ['$dept.name', 'Unassigned'] }, count: 1 } },
      ]),
      Employee.aggregate([
        { $match: { employmentStatus: { $nin: INACTIVE_EMPLOYMENT_STATUSES } } },
        { $group: { _id: { $ifNull: ['$designation', 'Employee'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Project.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Project.find()
        .populate('owners', 'designation fullName employeeId')
        .select('name code status projectRole owners progress dueDate')
        .lean(),
      Certificate.find()
        .select('employee user title issuer notes file createdAt updatedAt')
        .populate('employee', 'fullName employeeId designation')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      role === ROLES.ADMIN ? AuditLog.find().sort({ timestamp: -1 }).limit(6).select('action actorName resourceType description timestamp status').lean() : [],
      Project.find().sort({ updatedAt: -1 }).limit(5).select('name code status projectRole progress dueDate').lean(),
      Task.find().sort({ updatedAt: -1 }).limit(8).populate('assignedTo', 'fullName employeeId').select('title category status priority progress dueDate assignedTo').lean(),
    ]);

    const roleMap = new Map();
    const ensureRole = (name) => {
      const key = String(name || 'Employee').trim() || 'Employee';
      if (!roleMap.has(key)) {
        roleMap.set(key, { role: key, members: 0, totalProjects: 0, completedProjects: 0 });
      }
      return roleMap.get(key);
    };

    for (const r of roleEmployeesAgg) {
      ensureRole(r._id).members = r.count;
    }

    for (const proj of allProjectsForRoles) {
      const rolesTouched = new Set();
      if (proj.projectRole && proj.projectRole.trim()) {
        rolesTouched.add(proj.projectRole.trim());
      } else if (Array.isArray(proj.owners) && proj.owners.length > 0) {
        proj.owners.forEach((o) => {
          if (o?.designation) rolesTouched.add(o.designation.trim());
        });
      }
      if (rolesTouched.size === 0) rolesTouched.add('General');
      for (const rName of rolesTouched) {
        const entry = ensureRole(rName);
        entry.totalProjects += 1;
        if (proj.status === 'completed') entry.completedProjects += 1;
      }
    }

    const roleSummary = [...roleMap.values()].sort(
      (a, b) => b.members - a.members || b.completedProjects - a.completedProjects
    );

    const completionRate = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;
    const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return sendSuccess(res, {
      data: {
        role,
        metrics: {
          totalMembers,
          activeEmployees,
          formerEmployees,
          pendingRegistrations,
          departmentsCount,
          teamsCount,
          totalProjects,
          activeProjects,
          completedProjects,
          completionRate,
          certificatesCount,
          pendingRequests,
          submittedFeedback,
          publishedTests,
          publishedPolicies,
          auditLogsCount,
          backupsCount,
          totalTasks,
          completedTasks,
          inProgressTasks,
          taskCompletionRate,
          todayAttendancePresent,
        },
        roleSummary,
        charts: {
          departmentDistribution: deptAgg,
          roleDistribution: roleEmployeesAgg.map((r) => ({ name: r._id || 'Employee', count: r.count })),
          projectStatuses: projectStatusAgg.map((p) => ({ name: p._id, value: p.count })),
          taskStatuses: taskStatusAgg.map((t) => ({ name: t._id, value: t.count })),
        },
        recentCertificates,
        recentAudit,
        recentProjects,
        recentTasks,
      },
    });
  }

  if (role === ROLES.TEAM_LEADER) {
    const ledTeams = req.employee
      ? await Team.find({
          $or: [{ teamLeader: req.employee._id }, { _id: req.employee.primaryTeam }],
          status: 'active',
        })
          .populate('department', 'name code')
          .populate('members', 'fullName employeeId designation employmentStatus')
          .lean()
      : [];

    const teamIds = ledTeams.map((t) => t._id);
    const memberIds = [...new Set(ledTeams.flatMap((t) => (t.members || []).map((m) => String(m._id))))];

    const [teamProjects, teamResults, myRequests] = await Promise.all([
      Project.find({ teams: { $in: teamIds } }).select('name code status progress dueDate').lean(),
      Result.find({ employee: { $in: memberIds }, status: 'published' })
        .populate('employee', 'fullName employeeId')
        .populate('test', 'title weekNumber')
        .sort({ publishedAt: -1 })
        .limit(10)
        .lean(),
      Request.countDocuments({ requester: req.user._id, status: { $in: ['pending', 'in_review'] } }),
    ]);

    return sendSuccess(res, {
      data: {
        role,
        teams: ledTeams,
        metrics: {
          assignedTeams: ledTeams.length,
          teamMembers: memberIds.length,
          teamProjects: teamProjects.length,
          publishedTeamResults: teamResults.length,
          myPendingRequests: myRequests,
        },
        teamProjects,
        teamResults,
      },
    });
  }

  // Employee self-service dashboard
  const myEmpId = req.employee?._id || null;
  const activeMemberships = myEmpId
    ? await ProjectMembership.find({ employee: myEmpId, status: 'active' }).select('project').lean()
    : [];
  const teamProjIds = req.employee?.primaryTeam
    ? (await Project.find({ teams: req.employee.primaryTeam }).select('_id').lean()).map((p) => p._id)
    : [];
  const allProjIds = [...new Set([...activeMemberships.map((m) => String(m.project)), ...teamProjIds.map(String)])];

  const [
    myProjects,
    myResults,
    publishedPolicies,
    myAcks,
    myRequests,
    myFeedbackCount,
    unreadNotifications,
    myTasks,
    myAttendance,
    myCertificatesCount,
  ] = await Promise.all([
    Project.find({ _id: { $in: allProjIds } }).select('name code status progress dueDate priority githubUrl projectUrl').lean(),
    myEmpId
      ? Result.find({ employee: myEmpId, status: 'published' })
          .populate('test', 'title weekNumber testDate')
          .sort({ publishedAt: -1 })
          .lean()
      : [],
    Policy.find({ status: 'published', requiresAcknowledgement: true }).select('_id version').lean(),
    PolicyAcknowledgement.find({ user: req.user._id }).select('policy policyVersion').lean(),
    Request.find({ requester: req.user._id }).sort({ createdAt: -1 }).limit(5).select('ticketNumber subject status createdAt').lean(),
    Feedback.countDocuments({ submittedBy: req.user._id }),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    Task.find({ assignedToUser: req.user._id }).populate('project', 'name code').sort({ dueDate: 1, createdAt: -1 }).limit(20).lean(),
    Attendance.find({ user: req.user._id }).sort({ date: -1 }).limit(14).lean(),
    Certificate.countDocuments({ user: req.user._id }),
  ]);

  const ackSet = new Set(myAcks.map((a) => `${a.policy}:${a.policyVersion}`));
  const pendingPolicies = publishedPolicies.filter((p) => !ackSet.has(`${p._id}:${p.version}`)).length;
  const avgScore =
    myResults.length > 0
      ? Math.round((myResults.reduce((s, r) => s + (r.percentage || 0), 0) / myResults.length) * 10) / 10
      : 0;
  const todayAttendance = myAttendance.find((a) => a.date === todayStr) || null;
  const taskStats = {
    total: myTasks.length,
    todo: myTasks.filter((t) => t.status === 'todo').length,
    inProgress: myTasks.filter((t) => t.status === 'in_progress').length,
    submitted: myTasks.filter((t) => t.status === 'submitted').length,
    completed: myTasks.filter((t) => t.status === 'completed').length,
  };

  return sendSuccess(res, {
    data: {
      role,
      metrics: {
        myProjects: myProjects.length,
        publishedResults: myResults.length,
        averageScore: avgScore,
        pendingPolicies,
        openRequests: myRequests.filter((r) => ['pending', 'in_review'].includes(r.status)).length,
        myFeedbackCount,
        unreadNotifications,
        myCertificatesCount,
        myTasksTotal: taskStats.total,
        myTasksCompleted: taskStats.completed,
        myTasksActive: taskStats.todo + taskStats.inProgress,
        myTasksSubmitted: taskStats.submitted,
        presentDaysRecent: myAttendance.filter((a) => ['present', 'late', 'half_day'].includes(a.status)).length,
      },
      todayAttendance,
      taskStats,
      myTasks,
      myAttendance,
      myProjects,
      myResults: myResults.slice(0, 6),
      myRequests,
    },
  });
});

module.exports = {
  getRegistrations,
  approveRegistration,
  rejectRegistration,
  listEmployees,
  getLeadership,
  getMyProfile,
  updateMyProfile,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  getDashboardStats,
};
