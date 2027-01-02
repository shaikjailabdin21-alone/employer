const Result = require('../models/Result');
const Test = require('../models/Test');
const Employee = require('../models/Employee');
const Team = require('../models/Team');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { ROLES } = require('../utils/constants');
const { isCompanyWideReader, isSelfOnlyRole } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const INTEREST_LEVELS = ['', 'low', 'moderate', 'high', 'very_high'];
const VISIT_STATUSES = ['', 'scheduled', 'confirmed', 'visited', 'joined', 'rescheduled', 'no_show', 'cancelled'];

function computeSubjectPct(obtained, max) {
  const m = Number(max || 0);
  const o = Number(obtained || 0);
  return m > 0 ? Math.round((o / m) * 10000) / 100 : 0;
}

function enrichResult(result) {
  if (!result) return result;
  const scores = (result.subjectScores || []).map((s) => ({
    ...s,
    percentage: typeof s.percentage === 'number' && (s.percentage > 0 || Number(s.marksObtained) === 0)
      ? s.percentage
      : computeSubjectPct(s.marksObtained, s.maxMarks),
  }));
  return {
    ...result,
    subjectScores: scores,
  };
}

function getEmployeeProjectionForRole(role) {
  if (role === ROLES.ADMIN) {
    return 'fullName employeeId email phone designation department primaryTeam joiningDate employmentStatus resignationDate address skills emergencyContact notes academyStartupInterest visitJoiningSchedule user';
  }
  if (role === ROLES.HR || role === ROLES.CEO || role === ROLES.COO) {
    return 'fullName employeeId email phone designation department primaryTeam joiningDate employmentStatus resignationDate address skills emergencyContact academyStartupInterest visitJoiningSchedule user';
  }
  if (isSelfOnlyRole(role)) {
    return [
      'fullName employeeId email phone designation department primaryTeam joiningDate employmentStatus skills user',
      'academyStartupInterest.academyInterestPercent academyStartupInterest.startupInterestPercent academyStartupInterest.interestLevel academyStartupInterest.careerPreferences academyStartupInterest.areasOfInterest academyStartupInterest.updatedAt',
      'visitJoiningSchedule.expectedVisitDate visitJoiningSchedule.expectedArrivalTime visitJoiningSchedule.actualArrivalDate visitJoiningSchedule.actualArrivalTime visitJoiningSchedule.status visitJoiningSchedule.updatedAt',
    ].join(' ');
  }
  // Team Leader: strictly non-confidential summary fields
  return 'fullName employeeId designation department primaryTeam joiningDate employmentStatus';
}

function sanitizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatDateIso(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function parseOptionalPercent(value, fieldLabel) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new AppError(`${fieldLabel} must be between 0 and 100.`, 400, 'INVALID_PERCENTAGE');
  }
  return Math.round(num * 100) / 100;
}

function parseOptionalDate(value, fieldLabel) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(`${fieldLabel} must be a valid date.`, 400, 'INVALID_DATE');
  }
  return d;
}

async function buildAuthorizedResultFilter(req) {
  const { testId, employeeId, status, department, team, subject, resultOutcome, search } = req.query;
  const filter = {};
  if (testId) filter.test = testId;
  if (status) filter.status = status;
  if (resultOutcome === 'pass') filter.passed = true;
  if (resultOutcome === 'fail') filter.passed = false;

  if (isSelfOnlyRole(req.user.role)) {
    filter.user = req.user._id;
  } else if (req.user.role === ROLES.TEAM_LEADER) {
    if (!req.employee) return { empty: true };
    const ledTeams = await Team.find({ teamLeader: req.employee._id, status: 'active' }).select('members').lean();
    const memberIds = ledTeams.flatMap((t) => t.members || []);
    const primaryPeers = req.employee.primaryTeam
      ? (await Employee.find({ primaryTeam: req.employee.primaryTeam }).select('_id').lean()).map((e) => e._id)
      : [];
    const allowedIds = [...new Set([...memberIds, ...primaryPeers, req.employee._id].map(String))];
    filter.employee = { $in: allowedIds };
    filter.status = 'published';
  } else if (employeeId) {
    filter.employee = employeeId;
  }

  // Optional employee-based filters (department, team, search) for Admin, CEO, COO & HR
  if (isCompanyWideReader(req.user.role) && (department || team || search)) {
    const empFilter = {};
    if (department) empFilter.department = department;
    if (team) empFilter.primaryTeam = team;
    if (search) {
      const rx = new RegExp(String(search).trim(), 'i');
      empFilter.$or = [{ fullName: rx }, { employeeId: rx }, { email: rx }, { designation: rx }];
    }
    const matchingEmployees = await Employee.find(empFilter).select('_id').lean();
    const matchedIds = matchingEmployees.map((e) => String(e._id));
    if (employeeId && !matchedIds.includes(String(employeeId))) {
      return { empty: true };
    }
    filter.employee = employeeId ? employeeId : { $in: matchedIds };
  }

  if (subject) {
    const rx = new RegExp(String(subject).trim(), 'i');
    filter.$or = [
      { 'subjectScores.subjectName': rx },
      { 'subjectScores.customSubjectLabel': rx },
      { 'selectedSubjects.subjectName': rx },
    ];
  }

  return { filter, empty: false };
}

const listResults = asyncHandler(async (req, res) => {
  const { filter, empty } = await buildAuthorizedResultFilter(req);
  if (empty) return sendSuccess(res, { data: { results: [] } });

  const empSelect = getEmployeeProjectionForRole(req.user.role);
  const query = Result.find(filter)
    .populate('test', 'title code weekNumber year testDate subjects status')
    .populate({
      path: 'employee',
      select: empSelect,
      populate: [
        { path: 'department', select: 'name code' },
        { path: 'primaryTeam', select: 'name code' },
        ...(isCompanyWideReader(req.user.role)
          ? [{ path: 'user', select: 'username role accountStatus isActive lastLoginAt' }]
          : []),
      ],
    })
    .sort({ createdAt: -1 });

  const results = (await query.lean()).map(enrichResult);

  return sendSuccess(res, { data: { results } });
});

// Complete employee assessment profile (details + interest + schedule + all historical results)
const getEmployeeAssessmentProfile = asyncHandler(async (req, res) => {
  const { employeeId } = req.params;
  const employee = await Employee.findById(employeeId)
    .select(getEmployeeProjectionForRole(req.user.role))
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code teamLeader')
    .populate(isCompanyWideReader(req.user.role) ? { path: 'user', select: 'username role accountStatus isActive lastLoginAt' } : { path: 'user', select: '_id' })
    .lean();

  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');

  if (isSelfOnlyRole(req.user.role)) {
    if (String(employee.user?._id || employee.user) !== String(req.user._id)) {
      throw new AppError('You are not authorized to view another employee profile.', 403, 'FORBIDDEN');
    }
  } else if (req.user.role === ROLES.TEAM_LEADER) {
    const isSelf = req.employee && String(employee._id) === String(req.employee._id);
    const sameTeam = req.employee?.primaryTeam && employee.primaryTeam && String(req.employee.primaryTeam) === String(employee.primaryTeam._id);
    const leadsTeam = req.employee && employee.primaryTeam?.teamLeader && String(employee.primaryTeam.teamLeader) === String(req.employee._id);
    if (!isSelf && !sameTeam && !leadsTeam) {
      throw new AppError('You can only view members of your assigned team.', 403, 'FORBIDDEN');
    }
  }

  const resultFilter = { employee: employee._id };
  if (req.user.role === ROLES.TEAM_LEADER) resultFilter.status = 'published';

  const results = (
    await Result.find(resultFilter)
      .populate('test', 'title code weekNumber year testDate subjects status')
      .sort({ createdAt: -1 })
      .lean()
  ).map(enrichResult);

  return sendSuccess(res, { data: { employee, results } });
});

// Admin updates Academy/Startup interest & Visit/Joining schedule on the existing Employee record (no duplicates!)
const updateEmployeeAssessmentProfile = asyncHandler(async (req, res) => {
  const { employeeId } = req.params;
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');

  const { academyStartupInterest, visitJoiningSchedule } = req.body;
  const before = {
    academyStartupInterest: employee.academyStartupInterest ? employee.academyStartupInterest.toObject?.() || employee.academyStartupInterest : null,
    visitJoiningSchedule: employee.visitJoiningSchedule ? employee.visitJoiningSchedule.toObject?.() || employee.visitJoiningSchedule : null,
  };

  if (academyStartupInterest && typeof academyStartupInterest === 'object') {
    const existing = employee.academyStartupInterest?.toObject
      ? employee.academyStartupInterest.toObject()
      : { ...(employee.academyStartupInterest || {}) };
    const academyPct = parseOptionalPercent(academyStartupInterest.academyInterestPercent, 'Academy interest (%)');
    const startupPct = parseOptionalPercent(academyStartupInterest.startupInterestPercent, 'Startup interest (%)');

    if (academyPct !== undefined) existing.academyInterestPercent = academyPct;
    if (startupPct !== undefined) existing.startupInterestPercent = startupPct;

    if (academyStartupInterest.interestLevel !== undefined) {
      const lvl = String(academyStartupInterest.interestLevel || '').trim();
      if (!INTEREST_LEVELS.includes(lvl)) {
        throw new AppError('Invalid interest level.', 400, 'INVALID_INTEREST_LEVEL');
      }
      existing.interestLevel = lvl;
    }
    if (academyStartupInterest.careerPreferences !== undefined) {
      existing.careerPreferences = String(academyStartupInterest.careerPreferences || '').trim().slice(0, 500);
    }
    if (academyStartupInterest.areasOfInterest !== undefined) {
      const list = Array.isArray(academyStartupInterest.areasOfInterest)
        ? academyStartupInterest.areasOfInterest
        : String(academyStartupInterest.areasOfInterest || '').split(',');
      existing.areasOfInterest = [...new Set(list.map((x) => String(x).trim()).filter(Boolean))].slice(0, 20);
    }
    if (academyStartupInterest.notes !== undefined) {
      existing.notes = String(academyStartupInterest.notes || '').trim().slice(0, 1000);
    }
    existing.updatedBy = req.user._id;
    existing.updatedAt = new Date();
    employee.set('academyStartupInterest', existing);
    employee.markModified('academyStartupInterest');
  }

  if (visitJoiningSchedule && typeof visitJoiningSchedule === 'object') {
    const existing = employee.visitJoiningSchedule?.toObject
      ? employee.visitJoiningSchedule.toObject()
      : { ...(employee.visitJoiningSchedule || {}) };
    const expDate = parseOptionalDate(visitJoiningSchedule.expectedVisitDate, 'Expected visit date');
    const actDate = parseOptionalDate(visitJoiningSchedule.actualArrivalDate, 'Actual arrival date');

    if (expDate !== undefined) existing.expectedVisitDate = expDate;
    if (actDate !== undefined) existing.actualArrivalDate = actDate;

    if (visitJoiningSchedule.expectedArrivalTime !== undefined) {
      existing.expectedArrivalTime = String(visitJoiningSchedule.expectedArrivalTime || '').trim().slice(0, 20);
    }
    if (visitJoiningSchedule.actualArrivalTime !== undefined) {
      existing.actualArrivalTime = String(visitJoiningSchedule.actualArrivalTime || '').trim().slice(0, 20);
    }
    if (visitJoiningSchedule.status !== undefined) {
      const st = String(visitJoiningSchedule.status || '').trim();
      if (!VISIT_STATUSES.includes(st)) {
        throw new AppError('Invalid visit/joining status.', 400, 'INVALID_VISIT_STATUS');
      }
      existing.status = st;
    }
    if (visitJoiningSchedule.notes !== undefined) {
      existing.notes = String(visitJoiningSchedule.notes || '').trim().slice(0, 1000);
    }
    existing.updatedBy = req.user._id;
    existing.updatedAt = new Date();
    employee.set('visitJoiningSchedule', existing);
    employee.markModified('visitJoiningSchedule');
  }

  employee.updatedBy = req.user._id;
  await employee.save();

  await logAudit({
    actor: req.user,
    action: 'EMPLOYEE_ASSESSMENT_PROFILE_UPDATED',
    resourceType: 'Employee',
    resourceId: String(employee._id),
    description: `Updated Academy/Startup interest and/or Visit/Joining schedule for ${employee.employeeId} (${employee.fullName}).`,
    before,
    after: {
      academyStartupInterest: employee.academyStartupInterest,
      visitJoiningSchedule: employee.visitJoiningSchedule,
    },
    req,
  });

  const populated = await Employee.findById(employee._id)
    .select(getEmployeeProjectionForRole(ROLES.ADMIN))
    .populate('department', 'name code')
    .populate('primaryTeam', 'name code')
    .populate('user', 'username role accountStatus isActive lastLoginAt')
    .lean();

  return sendSuccess(res, {
    message: 'Interest and schedule details updated successfully.',
    data: { employee: populated },
  });
});

// Employee selects subjects/topics (including editable "Other" subject label) for a published test
const selectSubjects = asyncHandler(async (req, res) => {
  const { testId, selectedSubjects = [] } = req.body;
  if (!req.employee) {
    throw new AppError('Only linked employees can select test subjects.', 400, 'EMPLOYEE_REQUIRED');
  }

  const test = await Test.findById(testId);
  if (!test || test.status !== 'published') {
    throw new AppError('Published test not found.', 404, 'TEST_NOT_FOUND');
  }

  const validated = [];
  for (const sel of selectedSubjects) {
    const subj = test.subjects.id(sel.subjectId);
    if (!subj) {
      throw new AppError('One or more selected subjects do not belong to this test.', 400, 'INVALID_SUBJECT');
    }
    const customLabel = subj.isEditableOther ? String(sel.customSubjectLabel || '').trim() : '';
    if (subj.isEditableOther && !customLabel) {
      throw new AppError('Please specify a custom name for the "Other" subject.', 400, 'CUSTOM_SUBJECT_REQUIRED');
    }
    validated.push({
      subjectId: subj._id,
      subjectName: subj.name,
      customSubjectLabel: customLabel,
      selectedTopic: String(sel.selectedTopic || (subj.topics[0] || '')).trim(),
    });
  }

  let result = await Result.findOne({ test: test._id, employee: req.employee._id });
  if (result && ['graded', 'published'].includes(result.status)) {
    throw new AppError('Subjects cannot be changed after marks have been graded or published.', 409, 'ALREADY_GRADED');
  }

  if (!result) {
    result = await Result.create({
      test: test._id,
      employee: req.employee._id,
      user: req.user._id,
      selectedSubjects: validated,
      status: 'selected',
    });
  } else {
    result.selectedSubjects = validated;
    await result.save();
  }

  return sendSuccess(res, {
    message: 'Subjects saved successfully.',
    data: { result },
  });
});

// Admin enters or updates marks and optionally publishes result
const upsertMarks = asyncHandler(async (req, res) => {
  const { testId, employeeId, subjectScores = [], overallRemarks = '', publish = false } = req.body;

  const [test, employee] = await Promise.all([
    Test.findById(testId),
    Employee.findById(employeeId),
  ]);
  if (!test) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');
  if (!employee) throw new AppError('Employee not found.', 404, 'EMPLOYEE_NOT_FOUND');

  const sanitizedScores = subjectScores.map((s) => {
    const maxMarks = Math.max(Number(s.maxMarks) || 100, 1);
    const marksObtained = Math.min(Math.max(Number(s.marksObtained) || 0, 0), maxMarks);
    return {
      subjectId: s.subjectId || null,
      subjectName: String(s.subjectName).trim(),
      customSubjectLabel: String(s.customSubjectLabel || '').trim(),
      topic: String(s.topic || '').trim(),
      marksObtained,
      maxMarks,
      percentage: computeSubjectPct(marksObtained, maxMarks),
      passingMarks: Math.max(Number(s.passingMarks) || 0, 0),
      remarks: String(s.remarks || '').trim(),
    };
  });

  let result = await Result.findOne({ test: test._id, employee: employee._id });
  const before = result ? { totalObtained: result.totalObtained, status: result.status } : null;

  if (!result) {
    result = new Result({
      test: test._id,
      employee: employee._id,
      user: employee.user,
      subjectScores: sanitizedScores,
    });
  } else {
    result.subjectScores = sanitizedScores;
  }

  result.overallRemarks = String(overallRemarks || '').trim();
  result.recalculateTotals();
  result.gradedBy = req.user._id;
  result.gradedAt = new Date();
  result.status = publish ? 'published' : 'graded';
  if (publish) result.publishedAt = new Date();
  await result.save();

  if (publish) {
    await createNotification({
      recipientId: employee.user,
      category: 'result',
      title: `Result Published: ${test.title}`,
      message: `Your marks for ${test.title} (${result.percentage}% · Grade ${result.grade}) are now available.`,
      targetType: 'result',
      targetId: String(result._id),
      link: '/employee/results',
    });
  }

  await logAudit({
    actor: req.user,
    action: publish ? 'RESULT_PUBLISHED' : 'RESULT_GRADED',
    resourceType: 'Result',
    resourceId: String(result._id),
    description: `${publish ? 'Published' : 'Saved'} marks for ${employee.employeeId} on test ${test.code} (${result.totalObtained}/${result.totalMax}).`,
    before,
    after: { totalObtained: result.totalObtained, totalMax: result.totalMax, percentage: result.percentage, grade: result.grade, status: result.status },
    req,
  });

  return sendSuccess(res, {
    message: publish ? 'Marks saved and result published.' : 'Marks saved successfully.',
    data: { result: enrichResult(result.toObject()) },
  });
});

// Admin & HR CSV export of filtered marks, interest, and schedule details
const exportResultsCsv = asyncHandler(async (req, res) => {
  const { filter, empty } = await buildAuthorizedResultFilter(req);
  const results = empty
    ? []
    : (
        await Result.find(filter)
          .populate('test', 'title code weekNumber year testDate')
          .populate({
            path: 'employee',
            select: getEmployeeProjectionForRole(req.user.role),
            populate: [
              { path: 'department', select: 'name code' },
              { path: 'primaryTeam', select: 'name code' },
            ],
          })
          .sort({ createdAt: -1 })
          .lean()
      ).map(enrichResult);

  const headers = [
    'Employee ID',
    'Full Name',
    'Email',
    'Phone',
    'Designation',
    'Department',
    'Team',
    'Employment Status',
    'Exam Title',
    'Exam Code',
    'Week',
    'Subjects & Marks',
    'Total Obtained',
    'Total Max',
    'Overall Percentage (%)',
    'Grade',
    'Result Status',
    'Outcome',
    'Academy Interest (%)',
    'Startup Interest (%)',
    'Interest Level',
    'Career Preferences',
    'Areas of Interest',
    'Expected Visit Date',
    'Expected Arrival Time',
    'Actual Arrival Date',
    'Actual Arrival Time',
    'Visit/Joining Status',
  ];

  const rows = results.map((r) => {
    const emp = r.employee || {};
    const interest = emp.academyStartupInterest || {};
    const schedule = emp.visitJoiningSchedule || {};
    const subjSummary = (r.subjectScores || [])
      .map((s) => `${s.customSubjectLabel || s.subjectName}: ${s.marksObtained}/${s.maxMarks} (${s.percentage}%)`)
      .join(' | ');
    const outcome = (r.subjectScores || []).length === 0 ? 'Pending' : r.passed ? 'Pass' : 'Fail';

    return [
      emp.employeeId || '',
      emp.fullName || '',
      emp.email || '',
      emp.phone || '',
      emp.designation || '',
      emp.department?.name || '',
      emp.primaryTeam?.name || '',
      emp.employmentStatus || '',
      r.test?.title || '',
      r.test?.code || '',
      r.test?.weekNumber || '',
      subjSummary,
      r.totalObtained ?? 0,
      r.totalMax ?? 0,
      r.percentage ?? 0,
      r.grade || 'N/A',
      r.status || '',
      outcome,
      interest.academyInterestPercent ?? 'Not recorded',
      interest.startupInterestPercent ?? 'Not recorded',
      interest.interestLevel || 'Not recorded',
      interest.careerPreferences || '',
      (interest.areasOfInterest || []).join('; '),
      formatDateIso(schedule.expectedVisitDate),
      schedule.expectedArrivalTime || '',
      formatDateIso(schedule.actualArrivalDate),
      schedule.actualArrivalTime || '',
      schedule.status || 'Not recorded',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  const csv = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\r\n');

  await logAudit({
    actor: req.user,
    action: 'RESULTS_EXPORTED',
    resourceType: 'Result',
    resourceId: 'csv-export',
    description: `Exported ${results.length} Marks & Results record(s) to CSV.`,
    req,
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="records-marks-results.csv"');
  return res.status(200).send(csv);
});

module.exports = {
  listResults,
  getEmployeeAssessmentProfile,
  updateEmployeeAssessmentProfile,
  selectSubjects,
  upsertMarks,
  exportResultsCsv,
};
