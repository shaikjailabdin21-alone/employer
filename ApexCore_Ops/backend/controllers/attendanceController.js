const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const { logAudit } = require('../services/auditService');
const { ATTENDANCE_STATUSES, WORK_MODES } = require('../utils/constants');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

function todayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const getMyAttendance = asyncHandler(async (req, res) => {
  const today = todayDateKey();
  const records = await Attendance.find({ user: req.user._id })
    .sort({ date: -1 })
    .limit(60)
    .lean();

  const todayRecord = records.find((r) => r.date === today) || null;
  const summary = {
    present: records.filter((r) => r.status === 'present').length,
    late: records.filter((r) => r.status === 'late').length,
    halfDay: records.filter((r) => r.status === 'half_day').length,
    absent: records.filter((r) => r.status === 'absent').length,
    onLeave: records.filter((r) => r.status === 'on_leave').length,
  };

  return sendSuccess(res, {
    data: { today, todayRecord, records, summary },
  });
});

const checkIn = asyncHandler(async (req, res) => {
  if (!req.employee) {
    throw new AppError('An employee profile is required to check in.', 400, 'EMPLOYEE_REQUIRED');
  }

  const today = todayDateKey();
  const existing = await Attendance.findOne({ employee: req.employee._id, date: today });
  if (existing && existing.checkInAt) {
    throw new AppError('You have already checked in today.', 409, 'ALREADY_CHECKED_IN');
  }

  const workMode = WORK_MODES.includes(req.body.workMode) ? req.body.workMode : 'onsite';
  const notes = String(req.body.notes || '').trim().slice(0, 500);
  const now = new Date();

  let record;
  if (existing) {
    existing.checkInAt = now;
    existing.workMode = workMode;
    if (notes) existing.notes = notes;
    if (existing.status === 'absent') existing.status = 'present';
    existing.updatedBy = req.user._id;
    await existing.save();
    record = existing;
  } else {
    record = await Attendance.create({
      employee: req.employee._id,
      user: req.user._id,
      date: today,
      checkInAt: now,
      status: 'present',
      workMode,
      notes,
      updatedBy: req.user._id,
    });
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Checked in successfully.',
    data: { record },
  });
});

const checkOut = asyncHandler(async (req, res) => {
  if (!req.employee) {
    throw new AppError('An employee profile is required to check out.', 400, 'EMPLOYEE_REQUIRED');
  }

  const today = todayDateKey();
  const record = await Attendance.findOne({ employee: req.employee._id, date: today });
  if (!record || !record.checkInAt) {
    throw new AppError('Please check in before checking out.', 400, 'NOT_CHECKED_IN');
  }
  if (record.checkOutAt) {
    throw new AppError('You have already checked out today.', 409, 'ALREADY_CHECKED_OUT');
  }

  record.checkOutAt = new Date();
  if (req.body.notes !== undefined) {
    record.notes = String(req.body.notes || '').trim().slice(0, 500);
  }
  record.updatedBy = req.user._id;
  await record.save();

  return sendSuccess(res, {
    message: 'Checked out successfully.',
    data: { record },
  });
});

const listAttendance = asyncHandler(async (req, res) => {
  const { date, status, employeeId, departmentId } = req.query;
  const filter = {};
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) filter.date = date;
  if (status && ATTENDANCE_STATUSES.includes(status)) filter.status = status;
  if (employeeId) filter.employee = employeeId;

  if (departmentId) {
    const emps = await Employee.find({ department: departmentId }).select('_id').lean();
    filter.employee = { $in: emps.map((e) => e._id) };
  }

  const records = await Attendance.find(filter)
    .populate({
      path: 'employee',
      select: 'fullName employeeId designation department employmentStatus',
      populate: { path: 'department', select: 'name code' },
    })
    .sort({ date: -1, createdAt: -1 })
    .limit(300)
    .lean();

  const summaryDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayDateKey();
  const todayCounts = await Attendance.aggregate([
    { $match: { date: summaryDate } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(ATTENDANCE_STATUSES.map((s) => [s, 0]));
  todayCounts.forEach((c) => { counts[c._id] = c.count; });

  return sendSuccess(res, {
    data: { records, summaryDate, summary: counts },
  });
});

const upsertAttendance = asyncHandler(async (req, res) => {
  const { employeeId, date, status = 'present', workMode = 'onsite', notes = '' } = req.body;
  const emp = await Employee.findById(employeeId).lean();
  if (!emp) throw new AppError('Employee not found.', 404, 'NOT_FOUND');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
    throw new AppError('Date must use YYYY-MM-DD format.', 400, 'INVALID_DATE');
  }
  const safeStatus = ATTENDANCE_STATUSES.includes(status) ? status : 'present';
  const safeMode = WORK_MODES.includes(workMode) ? workMode : 'onsite';

  const record = await Attendance.findOneAndUpdate(
    { employee: emp._id, date },
    {
      $set: {
        user: emp.user,
        status: safeStatus,
        workMode: safeMode,
        notes: String(notes || '').trim().slice(0, 500),
        updatedBy: req.user._id,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await logAudit({
    actor: req.user,
    action: 'ATTENDANCE_UPDATED',
    resourceType: 'Attendance',
    resourceId: String(record._id),
    description: `Marked ${emp.employeeId} (${emp.fullName}) as ${safeStatus} on ${date}.`,
    after: { employeeId: emp.employeeId, date, status: safeStatus, workMode: safeMode },
    req,
  });

  return sendSuccess(res, {
    message: 'Attendance record saved.',
    data: { record },
  });
});

const updateAttendanceById = asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  if (!record) throw new AppError('Attendance record not found.', 404, 'NOT_FOUND');

  const before = { status: record.status, workMode: record.workMode, notes: record.notes };
  if (req.body.status && ATTENDANCE_STATUSES.includes(req.body.status)) {
    record.status = req.body.status;
  }
  if (req.body.workMode && WORK_MODES.includes(req.body.workMode)) {
    record.workMode = req.body.workMode;
  }
  if (req.body.notes !== undefined) {
    record.notes = String(req.body.notes || '').trim().slice(0, 500);
  }
  record.updatedBy = req.user._id;
  await record.save();

  await logAudit({
    actor: req.user,
    action: 'ATTENDANCE_UPDATED',
    resourceType: 'Attendance',
    resourceId: String(record._id),
    description: `Updated attendance record for ${record.date}.`,
    before,
    after: { status: record.status, workMode: record.workMode, notes: record.notes },
    req,
  });

  return sendSuccess(res, {
    message: 'Attendance record updated.',
    data: { record },
  });
});

module.exports = {
  getMyAttendance,
  checkIn,
  checkOut,
  listAttendance,
  upsertAttendance,
  updateAttendanceById,
};
