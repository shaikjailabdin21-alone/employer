const fs = require('fs');
const path = require('path');
const Backup = require('../models/Backup');
const config = require('../config/environment');
const {
  createBackup,
  verifyBackup,
  restoreBackup,
  deleteBackup,
} = require('../services/backupService');
const { logAudit } = require('../services/auditService');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const listBackups = asyncHandler(async (req, res) => {
  const backups = await Backup.find()
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, {
    data: {
      backups,
      policy: {
        algorithm: 'AES-256-GCM',
        minKeep: config.backup.minKeep,
        retentionDays: config.backup.retentionDays,
        scheduleEnabled: config.backup.scheduleEnabled,
        cronExpression: config.backup.cronExpression,
      },
    },
  });
});

const triggerBackup = asyncHandler(async (req, res) => {
  const { notes = '', retentionProtected = false } = req.body || {};
  const backup = await createBackup({
    actor: req.user,
    triggerType: 'manual',
    notes,
    retentionProtected,
    req,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Encrypted backup ${backup.backupId} created successfully.`,
    data: { backup },
  });
});

const verifyBackupHandler = asyncHandler(async (req, res) => {
  const result = await verifyBackup(req.params.id, { actor: req.user, req });
  return sendSuccess(res, {
    message: 'Backup integrity verified (SHA-256 & AES-256-GCM auth tag valid).',
    data: result,
  });
});

const restoreBackupHandler = asyncHandler(async (req, res) => {
  const result = await restoreBackup(req.params.id, { actor: req.user, req });
  return sendSuccess(res, {
    message: `Backup ${result.restoredBackupId} restored safely. Audit History preserved intact.`,
    data: result,
  });
});

const downloadBackupHandler = asyncHandler(async (req, res) => {
  const backup = await Backup.findById(req.params.id).lean();
  if (!backup) throw new AppError('Backup not found.', 404, 'NOT_FOUND');

  const allowedBase = path.resolve(config.backup.dir);
  const resolved = path.resolve(backup.storagePath);
  if (!resolved.startsWith(allowedBase + path.sep) || !fs.existsSync(resolved)) {
    throw new AppError('Backup archive file is missing on storage.', 404, 'BACKUP_FILE_MISSING');
  }

  await logAudit({
    actor: req.user,
    action: 'BACKUP_DOWNLOADED',
    resourceType: 'Backup',
    resourceId: String(backup._id),
    description: `Admin downloaded encrypted backup archive ${backup.backupId}.`,
    req,
  });

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(resolved, backup.filename);
});

const toggleRetentionProtection = asyncHandler(async (req, res) => {
  const backup = await Backup.findById(req.params.id);
  if (!backup) throw new AppError('Backup not found.', 404, 'NOT_FOUND');

  backup.retentionProtected = Boolean(req.body.retentionProtected);
  await backup.save();

  await logAudit({
    actor: req.user,
    action: 'BACKUP_RETENTION_UPDATED',
    resourceType: 'Backup',
    resourceId: String(backup._id),
    description: `Backup ${backup.backupId} retention protection set to ${backup.retentionProtected}.`,
    req,
  });

  return sendSuccess(res, { message: 'Retention protection updated.', data: { backup } });
});

const deleteBackupHandler = asyncHandler(async (req, res) => {
  const result = await deleteBackup(req.params.id, { actor: req.user, req });
  return sendSuccess(res, {
    message: `Backup ${result.backupId} deleted.`,
    data: result,
  });
});

module.exports = {
  listBackups,
  triggerBackup,
  verifyBackupHandler,
  restoreBackupHandler,
  downloadBackupHandler,
  toggleRetentionProtection,
  deleteBackupHandler,
};
