const Team = require('../models/Team');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { INACTIVE_EMPLOYMENT_STATUSES, ROLES } = require('../utils/constants');
const { isSelfOnlyRole } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

async function removeFromCurrentPrimaryTeam(employee, newTeamId, reason) {
  if (!employee.primaryTeam || String(employee.primaryTeam) === String(newTeamId)) return;

  const oldTeam = await Team.findById(employee.primaryTeam);
  const now = new Date();
  if (oldTeam) {
    const wasLeader = oldTeam.teamLeader && String(oldTeam.teamLeader) === String(employee._id);
    oldTeam.members = (oldTeam.members || []).filter((m) => String(m) !== String(employee._id));
    oldTeam.historicalMembers.push({
      employee: employee._id,
      roleInTeam: wasLeader ? 'leader' : 'member',
      joinedAt: employee.joiningDate || now,
      leftAt: now,
      reason,
    });
    if (wasLeader) {
      oldTeam.formerLeaders.push({
        employee: employee._id,
        startedAt: oldTeam.teamLeaderAssignedAt || now,
        endedAt: now,
        reason,
      });
      oldTeam.teamLeader = null;
      oldTeam.teamLeaderAssignedAt = null;
    }
    await oldTeam.save();
  }

  employee.teamHistory.push({
    team: employee.primaryTeam,
    teamName: oldTeam?.name || 'Previous Team',
    roleInTeam: 'member',
    joinedAt: employee.joiningDate || now,
    leftAt: now,
    reason,
  });
}

const listTeams = asyncHandler(async (req, res) => {
  const { includeArchived } = req.query;
  const filter = includeArchived === 'true' ? {} : { status: 'active' };

  if (req.user.role === ROLES.TEAM_LEADER) {
    if (!req.employee) return sendSuccess(res, { data: { teams: [] } });
    filter.$or = [{ teamLeader: req.employee._id }, { _id: req.employee.primaryTeam }];
  } else if (isSelfOnlyRole(req.user.role)) {
    if (!req.employee?.primaryTeam) return sendSuccess(res, { data: { teams: [] } });
    filter._id = req.employee.primaryTeam;
  }

  const teams = await Team.find(filter)
    .populate('department', 'name code')
    .populate('teamLeader', 'fullName employeeId email designation employmentStatus')
    .populate('members', 'fullName employeeId email designation employmentStatus')
    .populate('historicalMembers.employee', 'fullName employeeId employmentStatus')
    .populate('formerLeaders.employee', 'fullName employeeId employmentStatus')
    .sort({ name: 1 })
    .lean();

  return sendSuccess(res, { data: { teams } });
});

const getTeamById = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id)
    .populate('department', 'name code')
    .populate('teamLeader', 'fullName employeeId email designation employmentStatus')
    .populate('members', 'fullName employeeId email designation employmentStatus')
    .populate('historicalMembers.employee', 'fullName employeeId employmentStatus')
    .populate('formerLeaders.employee', 'fullName employeeId employmentStatus')
    .lean();

  if (!team) throw new AppError('Team not found.', 404, 'NOT_FOUND');

  if (req.user.role === ROLES.TEAM_LEADER) {
    const allowed =
      req.employee &&
      (String(team.teamLeader?._id) === String(req.employee._id) ||
        String(req.employee.primaryTeam) === String(team._id));
    if (!allowed) throw new AppError('Access restricted to your assigned team.', 403, 'FORBIDDEN');
  } else if (isSelfOnlyRole(req.user.role)) {
    if (!req.employee?.primaryTeam || String(req.employee.primaryTeam) !== String(team._id)) {
      throw new AppError('Access restricted to your own team.', 403, 'FORBIDDEN');
    }
  }

  return sendSuccess(res, { data: { team } });
});

const createTeam = asyncHandler(async (req, res) => {
  const { name, code, description = '', departmentId, teamLeaderId = null } = req.body;
  const dept = await Department.findById(departmentId);
  if (!dept) throw new AppError('Department not found.', 404, 'DEPARTMENT_NOT_FOUND');

  let leader = null;
  if (teamLeaderId) {
    leader = await Employee.findById(teamLeaderId);
    if (!leader) throw new AppError('Selected Team Leader employee not found.', 404, 'EMPLOYEE_NOT_FOUND');
    if (INACTIVE_EMPLOYMENT_STATUSES.includes(leader.employmentStatus)) {
      throw new AppError('Resigned or terminated employees cannot be assigned as Team Leader.', 400, 'EMPLOYEE_INACTIVE');
    }
  }

  const team = await Team.create({
    name: String(name).trim(),
    code: String(code).trim().toUpperCase(),
    description: String(description).trim(),
    department: dept._id,
    teamLeader: leader ? leader._id : null,
    teamLeaderAssignedAt: leader ? new Date() : null,
    members: leader ? [leader._id] : [],
    createdBy: req.user._id,
  });

  if (leader) {
    await removeFromCurrentPrimaryTeam(leader, team._id, 'reassigned_as_leader');
    leader.primaryTeam = team._id;
    leader.teamHistory.push({
      team: team._id,
      teamName: team.name,
      roleInTeam: 'leader',
      joinedAt: new Date(),
    });
    await leader.save();

    await createNotification({
      recipientId: leader.user,
      category: 'team',
      title: 'Assigned as Team Leader',
      message: `You have been assigned as Team Leader for ${team.name}.`,
      targetType: 'team',
      targetId: String(team._id),
      link: '/team-leader/dashboard',
    });
  }

  await logAudit({
    actor: req.user,
    action: 'TEAM_CREATED',
    resourceType: 'Team',
    resourceId: String(team._id),
    description: `Created team ${team.name} (${team.code}).`,
    after: { name: team.name, code: team.code, department: dept.name, teamLeaderId },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Team created successfully.', data: { team } });
});

const updateTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw new AppError('Team not found.', 404, 'NOT_FOUND');

  const { name, code, description, departmentId, teamLeaderId, status } = req.body;
  const before = {
    name: team.name,
    teamLeader: team.teamLeader ? String(team.teamLeader) : null,
    status: team.status,
  };

  if (name !== undefined) team.name = String(name).trim();
  if (code !== undefined) team.code = String(code).trim().toUpperCase();
  if (description !== undefined) team.description = String(description).trim();
  if (departmentId) team.department = departmentId;
  if (status && ['active', 'archived'].includes(status)) team.status = status;

  if (teamLeaderId !== undefined) {
    const prevLeaderId = team.teamLeader ? String(team.teamLeader) : null;
    const nextLeaderId = teamLeaderId ? String(teamLeaderId) : null;
    if (prevLeaderId !== nextLeaderId) {
      if (prevLeaderId) {
        team.formerLeaders.push({
          employee: team.teamLeader,
          startedAt: team.teamLeaderAssignedAt || new Date(),
          endedAt: new Date(),
          reason: 'leader_changed',
        });
      }
      if (nextLeaderId) {
        const nextLeader = await Employee.findById(nextLeaderId);
        if (!nextLeader) throw new AppError('Team Leader employee not found.', 404, 'EMPLOYEE_NOT_FOUND');
        if (INACTIVE_EMPLOYMENT_STATUSES.includes(nextLeader.employmentStatus)) {
          throw new AppError('Resigned or terminated employees cannot lead an active team.', 400, 'EMPLOYEE_INACTIVE');
        }
        await removeFromCurrentPrimaryTeam(nextLeader, team._id, 'reassigned_as_leader');
        nextLeader.primaryTeam = team._id;
        await nextLeader.save();

        team.teamLeader = nextLeader._id;
        team.teamLeaderAssignedAt = new Date();
        if (!team.members.some((m) => String(m) === String(nextLeader._id))) {
          team.members.push(nextLeader._id);
        }

        await createNotification({
          recipientId: nextLeader.user,
          category: 'team',
          title: 'Assigned as Team Leader',
          message: `You are now Team Leader of ${team.name}.`,
          targetType: 'team',
          targetId: String(team._id),
          link: '/team-leader/dashboard',
        });
      } else {
        team.teamLeader = null;
        team.teamLeaderAssignedAt = null;
      }
    }
  }

  team.updatedBy = req.user._id;
  await team.save();

  await logAudit({
    actor: req.user,
    action: 'TEAM_UPDATED',
    resourceType: 'Team',
    resourceId: String(team._id),
    description: `Updated team ${team.name}.`,
    before,
    after: {
      name: team.name,
      teamLeader: team.teamLeader ? String(team.teamLeader) : null,
      status: team.status,
    },
    req,
  });

  return sendSuccess(res, { message: 'Team updated successfully.', data: { team } });
});

const assignTeamMember = asyncHandler(async (req, res) => {
  const { employeeId } = req.body;
  const [team, employee] = await Promise.all([
    Team.findById(req.params.id),
    Employee.findById(employeeId),
  ]);

  if (!team || team.status !== 'active') throw new AppError('Active team not found.', 404, 'TEAM_NOT_FOUND');
  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');

  if (INACTIVE_EMPLOYMENT_STATUSES.includes(employee.employmentStatus)) {
    throw new AppError(
      'Resigned or terminated employees cannot be assigned to an active team.',
      400,
      'EMPLOYEE_INACTIVE'
    );
  }

  // Enforce single active primary team: cleanly move out of prior team while preserving history
  await removeFromCurrentPrimaryTeam(employee, team._id, 'reassigned');

  employee.primaryTeam = team._id;
  const alreadyMember = team.members.some((m) => String(m) === String(employee._id));
  if (!alreadyMember) {
    team.members.push(employee._id);
    employee.teamHistory.push({
      team: team._id,
      teamName: team.name,
      roleInTeam: 'member',
      joinedAt: new Date(),
    });
  }

  await Promise.all([employee.save(), team.save()]);

  await createNotification({
    recipientId: employee.user,
    category: 'team',
    title: 'Team Assignment Updated',
    message: `You have been assigned to team ${team.name}.`,
    targetType: 'team',
    targetId: String(team._id),
    link: '/profile',
  });

  await logAudit({
    actor: req.user,
    action: 'TEAM_MEMBER_ASSIGNED',
    resourceType: 'Team',
    resourceId: String(team._id),
    description: `Assigned ${employee.employeeId} to primary team ${team.name}.`,
    after: { employeeId: employee.employeeId, teamName: team.name },
    req,
  });

  return sendSuccess(res, {
    message: `${employee.fullName} assigned to ${team.name}.`,
    data: { team },
  });
});

const removeTeamMember = asyncHandler(async (req, res) => {
  const { id, employeeId } = req.params;
  const { reason = 'removed_from_team' } = req.body || {};

  const [team, employee] = await Promise.all([Team.findById(id), Employee.findById(employeeId)]);
  if (!team) throw new AppError('Team not found.', 404, 'TEAM_NOT_FOUND');
  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');

  const now = new Date();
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

  if (employee.primaryTeam && String(employee.primaryTeam) === String(team._id)) {
    employee.primaryTeam = null;
  }
  employee.teamHistory.push({
    team: team._id,
    teamName: team.name,
    roleInTeam: wasLeader ? 'leader' : 'member',
    joinedAt: employee.joiningDate || now,
    leftAt: now,
    reason,
  });

  await Promise.all([team.save(), employee.save()]);

  await logAudit({
    actor: req.user,
    action: 'TEAM_MEMBER_REMOVED',
    resourceType: 'Team',
    resourceId: String(team._id),
    description: `Removed ${employee.employeeId} from active team ${team.name}; historical relationship preserved.`,
    before: { employeeId: employee.employeeId, wasLeader },
    req,
  });

  return sendSuccess(res, { message: 'Member removed from active team. History preserved.' });
});

module.exports = {
  listTeams,
  getTeamById,
  createTeam,
  updateTeam,
  assignTeamMember,
  removeTeamMember,
};
