const AuditLog = require('../models/AuditLog');
const { verifyAuditChain } = require('../services/auditService');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

// Append-only read interface: NO create/update/delete HTTP endpoints exist!
const listAuditLogs = asyncHandler(async (req, res) => {
  const { action, resourceType, status, search, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (action) filter.action = String(action).toUpperCase();
  if (resourceType) filter.resourceType = resourceType;
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    filter.$or = [{ description: regex }, { actorName: regex }, { actorEmail: regex }, { action: regex }];
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const skip = (pageNum - 1) * limitNum;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1, _id: -1 }).skip(skip).limit(limitNum).lean(),
    AuditLog.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: { logs },
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

const getAuditLogById = asyncHandler(async (req, res) => {
  const log = await AuditLog.findById(req.params.id).lean();
  if (!log) throw new AppError('Audit record not found.', 404, 'NOT_FOUND');
  return sendSuccess(res, { data: { log } });
});

const checkAuditIntegrity = asyncHandler(async (req, res) => {
  const result = await verifyAuditChain();
  return sendSuccess(res, {
    message: result.valid
      ? 'Audit History hash chain verified intact.'
      : 'Audit History integrity anomaly detected.',
    data: result,
  });
});

module.exports = { listAuditLogs, getAuditLogById, checkAuditIntegrity };
