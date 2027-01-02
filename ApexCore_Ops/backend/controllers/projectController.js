const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const ProjectMembership = require('../models/ProjectMembership');
const Employee = require('../models/Employee');
const Team = require('../models/Team');
const config = require('../config/environment');
const { notifyUsers } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { ROLES, INACTIVE_EMPLOYMENT_STATUSES, PROJECT_STATUSES } = require('../utils/constants');
const { isCompanyWideReader, isSelfOnlyRole } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

async function canAccessProject(user, employee, project) {
  if (isCompanyWideReader(user.role)) return true;
  if (!employee) return false;

  const isOwner = (project.owners || []).some((id) => String(id._id || id) === String(employee._id));
  if (isOwner) return true;

  const activeMembership = await ProjectMembership.exists({
    project: project._id,
    employee: employee._id,
    status: 'active',
  });
  if (activeMembership) return true;

  const projectTeamIds = (project.teams || []).map((t) => String(t._id || t));
  if (employee.primaryTeam && projectTeamIds.includes(String(employee.primaryTeam))) {
    return true;
  }

  if (user.role === ROLES.TEAM_LEADER) {
    const ledTeams = await Team.find({ teamLeader: employee._id, status: 'active' }).select('_id').lean();
    if (ledTeams.some((t) => projectTeamIds.includes(String(t._id)))) return true;
  }

  return false;
}

async function syncProjectNotifications(project, memberUserIds, teamIds) {
  const recipients = new Set((memberUserIds || []).map(String));
  if (teamIds && teamIds.length > 0) {
    const teams = await Team.find({ _id: { $in: teamIds }, status: 'active' })
      .populate('teamLeader', 'user employmentStatus')
      .populate('members', 'user employmentStatus')
      .lean();
    for (const t of teams) {
      if (t.teamLeader?.user && !INACTIVE_EMPLOYMENT_STATUSES.includes(t.teamLeader.employmentStatus)) {
        recipients.add(String(t.teamLeader.user));
      }
      for (const m of t.members || []) {
        if (m.user && !INACTIVE_EMPLOYMENT_STATUSES.includes(m.employmentStatus)) {
          recipients.add(String(m.user));
        }
      }
    }
  }
  if (recipients.size === 0) return;

  await notifyUsers([...recipients], {
    category: 'project',
    title: `Assigned to Project: ${project.name}`,
    message: `You are assigned to project ${project.name} (${project.code}). Status: ${project.status}.`,
    targetType: 'project',
    targetId: String(project._id),
    link: '/employee/projects',
  });
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeObjectIds(ids) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.map((id) => String(id || '').trim()).filter((id) => mongoose.isValidObjectId(id)))];
}

function parseOptionalDate(value, label) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(`${label} must be a valid date.`, 400, 'INVALID_DATE');
  }
  return d;
}

const listProjects = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const filter = {};
  if (status && PROJECT_STATUSES.includes(status)) filter.status = status;
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { name: regex },
      { code: regex },
      { description: regex },
      { projectRole: regex },
      { purpose: regex },
      { technologies: regex },
    ];
  }

  if (isSelfOnlyRole(req.user.role) || req.user.role === ROLES.TEAM_LEADER) {
    if (!req.employee) return sendSuccess(res, { data: { projects: [] } });
    const [activeMemberships, ledTeams] = await Promise.all([
      ProjectMembership.find({ employee: req.employee._id, status: 'active' }).select('project').lean(),
      req.user.role === ROLES.TEAM_LEADER
        ? Team.find({ teamLeader: req.employee._id, status: 'active' }).select('_id').lean()
        : [],
    ]);
    const memberProjectIds = activeMemberships.map((m) => m.project);
    const teamIds = [...ledTeams.map((t) => t._id)];
    if (req.employee.primaryTeam) teamIds.push(req.employee.primaryTeam);

    const accessFilter = {
      $or: [
        { _id: { $in: memberProjectIds } },
        { owners: req.employee._id },
        { teams: { $in: teamIds } },
      ],
    };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, accessFilter];
      delete filter.$or;
    } else {
      filter.$or = accessFilter.$or;
    }
  }

  const projects = await Project.find(filter)
    .populate('owners', 'fullName employeeId email designation')
    .populate('teams', 'name code teamLeader')
    .sort({ updatedAt: -1 })
    .lean();

  const projectIds = projects.map((p) => p._id);
  const activeCounts = projectIds.length
    ? await ProjectMembership.aggregate([
        { $match: { project: { $in: projectIds }, status: 'active' } },
        { $group: { _id: '$project', count: { $sum: 1 } } },
      ])
    : [];
  const countMap = new Map(activeCounts.map((c) => [String(c._id), c.count]));

  return sendSuccess(res, {
    data: {
      projects: projects.map((p) => ({
        ...p,
        activeMemberCount: countMap.get(String(p._id)) || 0,
      })),
    },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id)
    .populate('owners', 'fullName employeeId email designation')
    .populate('teams', 'name code teamLeader')
    .lean();
  if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

  const allowed = await canAccessProject(req.user, req.employee, project);
  if (!allowed) {
    throw new AppError('You do not have access to this project.', 403, 'PROJECT_ACCESS_DENIED');
  }

  const memberships = await ProjectMembership.find({ project: project._id })
    .populate('employee', 'fullName employeeId email designation employmentStatus')
    .sort({ status: 1, joinedAt: -1 })
    .lean();

  return sendSuccess(res, {
    data: {
      project,
      memberships: {
        active: memberships.filter((m) => m.status === 'active'),
        historical: memberships.filter((m) => m.status !== 'active'),
      },
    },
  });
});

function normalizeSafeUrl(value, label) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new AppError(`${label} must be a valid URL starting with http:// or https://.`, 400, 'INVALID_URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new AppError(`${label} must use http:// or https://.`, 400, 'INVALID_URL');
  }
  return raw;
}

function normalizeTechnologies(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
    ? input.split(',')
    : [];
  return [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))].slice(0, 30);
}

async function generateUniqueProjectCode(name) {
  const slug = String(name || 'PRJ')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6) || 'PRJ';
  for (let i = 0; i < 6; i += 1) {
    const candidate = `PRJ-${slug}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    if (!(await Project.exists({ code: candidate }))) return candidate;
  }
  return `PRJ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

const createProject = asyncHandler(async (req, res) => {
  const {
    name,
    code,
    description = '',
    projectRole = '',
    role = '',
    purpose = '',
    technologies = [],
    githubUrl = '',
    projectUrl = '',
    status = 'planning',
    priority = 'medium',
    progress = 0,
    startDate,
    dueDate,
    ownerIds = [],
    teamIds = [],
    memberIds = [],
  } = req.body;

  const cleanCode = String(code).trim().toUpperCase();
  if (await Project.exists({ code: cleanCode })) {
    throw new AppError(`Project code "${cleanCode}" already exists.`, 409, 'DUPLICATE_PROJECT_CODE');
  }

  const safeOwnerIds = sanitizeObjectIds(ownerIds);
  const safeTeamIds = sanitizeObjectIds(teamIds);
  const safeMemberIds = sanitizeObjectIds(memberIds);
  const parsedStart = parseOptionalDate(startDate, 'Start date') || new Date();
  const parsedDue = parseOptionalDate(dueDate, 'Due date') ?? null;

  const project = await Project.create({
    name: String(name).trim(),
    code: cleanCode,
    description: String(description).trim(),
    projectRole: String(projectRole || role || '').trim(),
    purpose: String(purpose || '').trim(),
    technologies: normalizeTechnologies(technologies),
    githubUrl: normalizeSafeUrl(githubUrl, 'GitHub URL'),
    projectUrl: normalizeSafeUrl(projectUrl, 'Project URL'),
    status: PROJECT_STATUSES.includes(status) ? status : 'planning',
    priority,
    progress: Math.min(Math.max(Number(progress) || 0, 0), 100),
    startDate: parsedStart,
    dueDate: parsedDue,
    completedAt: status === 'completed' ? new Date() : null,
    owners: safeOwnerIds,
    teams: safeTeamIds,
    createdBy: req.user._id,
  });

  const uniqueMemberIds = [...new Set([...safeOwnerIds, ...safeMemberIds])];
  const employees = uniqueMemberIds.length
    ? await Employee.find({ _id: { $in: uniqueMemberIds } }).lean()
    : [];

  const notifiedUserIds = [];
  for (const emp of employees) {
    if (INACTIVE_EMPLOYMENT_STATUSES.includes(emp.employmentStatus)) continue;
    const isOwner = safeOwnerIds.includes(String(emp._id));
    await ProjectMembership.create({
      project: project._id,
      employee: emp._id,
      user: emp.user,
      roleInProject: isOwner ? 'owner' : 'member',
      status: 'active',
      addedBy: req.user._id,
    });
    notifiedUserIds.push(emp.user);
  }

  await syncProjectNotifications(project, notifiedUserIds, safeTeamIds);

  await logAudit({
    actor: req.user,
    action: 'PROJECT_CREATED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `Created project ${project.name} (${project.code}).`,
    after: { name: project.name, code: project.code, status: project.status, teamCount: safeTeamIds.length, memberCount: notifiedUserIds.length },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Project created successfully.', data: { project } });
});

const createMyProject = asyncHandler(async (req, res) => {
  if (!req.employee) {
    throw new AppError('An employee profile is required to add a project.', 400, 'EMPLOYEE_REQUIRED');
  }

  const {
    name,
    projectRole = '',
    role = '',
    purpose = '',
    technologies = [],
    description = '',
    githubUrl = '',
    projectUrl = '',
    status = 'active',
  } = req.body;

  const cleanName = String(name || '').trim();
  const cleanRole = String(projectRole || role || '').trim();
  const cleanPurpose = String(purpose || '').trim();
  const cleanDesc = String(description || '').trim();
  const cleanTech = normalizeTechnologies(technologies);
  const cleanGithub = normalizeSafeUrl(githubUrl, 'GitHub URL');
  const cleanProjectUrl = normalizeSafeUrl(projectUrl, 'Project URL');
  const safeStatus = PROJECT_STATUSES.includes(status) ? status : 'active';
  const code = await generateUniqueProjectCode(cleanName);

  const project = await Project.create({
    name: cleanName,
    code,
    projectRole: cleanRole,
    purpose: cleanPurpose,
    technologies: cleanTech,
    description: cleanDesc,
    githubUrl: cleanGithub,
    projectUrl: cleanProjectUrl,
    status: safeStatus,
    priority: 'medium',
    progress: safeStatus === 'completed' ? 100 : 0,
    startDate: new Date(),
    owners: [req.employee._id],
    teams: req.employee.primaryTeam ? [req.employee.primaryTeam] : [],
    createdBy: req.user._id,
  });

  await ProjectMembership.create({
    project: project._id,
    employee: req.employee._id,
    user: req.user._id,
    roleInProject: 'owner',
    status: 'active',
    addedBy: req.user._id,
  });

  await logAudit({
    actor: req.user,
    action: 'USER_PROJECT_CREATED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `${req.user.name} added project "${project.name}" (${project.code}) from My Projects.`,
    after: { name: project.name, code: project.code, projectRole: cleanRole, technologies: cleanTech },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project added to My Projects.',
    data: { project },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

  const before = { status: project.status, progress: project.progress, teams: project.teams.map(String) };
  const {
    name, description, projectRole, role, purpose, technologies, githubUrl, projectUrl,
    status, priority, progress, startDate, dueDate, ownerIds, teamIds,
  } = req.body;

  if (name !== undefined) project.name = String(name).trim();
  if (description !== undefined) project.description = String(description).trim();
  if (projectRole !== undefined || role !== undefined) project.projectRole = String(projectRole ?? role).trim();
  if (purpose !== undefined) project.purpose = String(purpose).trim();
  if (technologies !== undefined) project.technologies = normalizeTechnologies(technologies);
  if (githubUrl !== undefined) project.githubUrl = normalizeSafeUrl(githubUrl, 'GitHub URL');
  if (projectUrl !== undefined) project.projectUrl = normalizeSafeUrl(projectUrl, 'Project URL');
  if (status && PROJECT_STATUSES.includes(status)) {
    project.status = status;
    if (status === 'completed') {
      if (!project.completedAt) project.completedAt = new Date();
    } else {
      project.completedAt = null;
    }
  }
  if (priority) project.priority = priority;
  if (progress !== undefined && progress !== '') {
    const num = Number(progress);
    if (!Number.isFinite(num)) {
      throw new AppError('Progress must be a number between 0 and 100.', 400, 'INVALID_PROGRESS');
    }
    project.progress = Math.min(Math.max(num, 0), 100);
  }
  if (startDate !== undefined && startDate !== '') {
    project.startDate = parseOptionalDate(startDate, 'Start date');
  }
  if (dueDate !== undefined) {
    project.dueDate = parseOptionalDate(dueDate, 'Due date');
  }
  if (Array.isArray(ownerIds)) project.owners = sanitizeObjectIds(ownerIds);

  let addedTeamIds = [];
  if (Array.isArray(teamIds)) {
    const safeTeams = sanitizeObjectIds(teamIds);
    const oldSet = new Set(project.teams.map(String));
    addedTeamIds = safeTeams.filter((tid) => !oldSet.has(tid));
    project.teams = safeTeams;
  }

  project.updatedBy = req.user._id;
  await project.save();

  if (addedTeamIds.length > 0) {
    await syncProjectNotifications(project, [], addedTeamIds);
  }

  await logAudit({
    actor: req.user,
    action: 'PROJECT_UPDATED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `Updated project ${project.name} (${project.code}).`,
    before,
    after: { status: project.status, progress: project.progress, teams: project.teams.map(String) },
    req,
  });

  return sendSuccess(res, { message: 'Project updated successfully.', data: { project } });
});

const addProjectMember = asyncHandler(async (req, res) => {
  const { employeeId, roleInProject = 'member' } = req.body;
  const [project, employee] = await Promise.all([
    Project.findById(req.params.id),
    Employee.findById(employeeId),
  ]);
  if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');
  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');
  if (INACTIVE_EMPLOYMENT_STATUSES.includes(employee.employmentStatus)) {
    throw new AppError('Resigned or terminated employees cannot be added to projects.', 400, 'EMPLOYEE_INACTIVE');
  }

  const existing = await ProjectMembership.findOne({
    project: project._id,
    employee: employee._id,
    status: 'active',
  });
  if (existing) {
    throw new AppError('Employee is already an active member of this project.', 409, 'ALREADY_MEMBER');
  }

  const membership = await ProjectMembership.create({
    project: project._id,
    employee: employee._id,
    user: employee.user,
    roleInProject,
    status: 'active',
    addedBy: req.user._id,
  });

  await notifyUsers([employee.user], {
    category: 'project',
    title: `Assigned to Project: ${project.name}`,
    message: `You were added to ${project.name} (${project.code}) as ${roleInProject}.`,
    targetType: 'project',
    targetId: String(project._id),
    link: '/employee/projects',
  });

  await logAudit({
    actor: req.user,
    action: 'PROJECT_MEMBER_ADDED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `Added ${employee.employeeId} to project ${project.code}.`,
    after: { employeeId: employee.employeeId, roleInProject },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Member added to project.', data: { membership } });
});

const removeProjectMember = asyncHandler(async (req, res) => {
  const { id, employeeId } = req.params;
  const { reason = 'removed_by_admin' } = req.body || {};

  const membership = await ProjectMembership.findOne({
    project: id,
    employee: employeeId,
    status: 'active',
  });
  if (!membership) throw new AppError('Active project membership not found.', 404, 'NOT_FOUND');

  // Preserve historical membership row — never delete!
  membership.status = 'removed';
  membership.leftAt = new Date();
  membership.removedBy = req.user._id;
  membership.removalReason = String(reason).trim();
  await membership.save();

  await logAudit({
    actor: req.user,
    action: 'PROJECT_MEMBER_REMOVED',
    resourceType: 'Project',
    resourceId: String(id),
    description: `Removed employee ${employeeId} from active project membership; historical record preserved.`,
    req,
  });

  return sendSuccess(res, { message: 'Member removed from active project roster. Membership history preserved.' });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    throw new AppError('Project not found.', 404, 'NOT_FOUND');
  }
  if (!req.file) {
    throw new AppError('Please attach a document file.', 400, 'FILE_REQUIRED');
  }

  project.documents.push({
    originalName: req.file.originalname,
    storedName: req.file.filename,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    description: String(req.body.description || '').trim(),
    uploadedBy: req.user._id,
    uploadedByName: req.user.name,
    uploadedAt: new Date(),
  });
  await project.save();

  const addedDoc = project.documents[project.documents.length - 1];
  await logAudit({
    actor: req.user,
    action: 'PROJECT_DOCUMENT_UPLOADED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `Uploaded document "${addedDoc.originalName}" to project ${project.code}.`,
    after: { docId: String(addedDoc._id), name: addedDoc.originalName, sizeBytes: addedDoc.sizeBytes },
    req,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Document uploaded securely.', data: { document: addedDoc } });
});

const downloadDocument = asyncHandler(async (req, res) => {
  const { id, docId } = req.params;
  const project = await Project.findById(id).lean();
  if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

  const allowed = await canAccessProject(req.user, req.employee, project);
  if (!allowed) {
    throw new AppError('You are not authorized to download documents from this project.', 403, 'DOCUMENT_ACCESS_DENIED');
  }

  const doc = (project.documents || []).find((d) => String(d._id) === String(docId));
  if (!doc) throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');

  // Strict path traversal prevention
  const safeBase = path.resolve(config.uploadsDir);
  const filePath = path.resolve(config.uploadsDir, path.basename(doc.storedName));
  if (!filePath.startsWith(safeBase + path.sep) || !fs.existsSync(filePath)) {
    throw new AppError('Document file is unavailable on server storage.', 404, 'FILE_MISSING');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(filePath, doc.originalName);
});

const deleteDocument = asyncHandler(async (req, res) => {
  const { id, docId } = req.params;
  const project = await Project.findById(id);
  if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

  const doc = project.documents.id(docId);
  if (!doc) throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');

  const safeBase = path.resolve(config.uploadsDir);
  const filePath = path.resolve(config.uploadsDir, path.basename(doc.storedName));
  const originalName = doc.originalName;
  project.documents.pull(docId);
  await project.save();

  if (filePath.startsWith(safeBase + path.sep) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  await logAudit({
    actor: req.user,
    action: 'PROJECT_DOCUMENT_DELETED',
    resourceType: 'Project',
    resourceId: String(project._id),
    description: `Removed document "${originalName}" from project ${project.code}.`,
    req,
  });

  return sendSuccess(res, { message: 'Document deleted successfully.' });
});

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  createMyProject,
  updateProject,
  addProjectMember,
  removeProjectMember,
  uploadDocument,
  downloadDocument,
  deleteDocument,
};
