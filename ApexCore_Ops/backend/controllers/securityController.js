const User = require('../models/User');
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
const {
  getStepUpStatus,
  setOrChangeStepUpPassword,
  verifyStepUpPassword,
} = require('../services/stepUpService');
const { verifyEmailConfig } = require('../config/email');
const { verifyAuditChain, logAudit } = require('../services/auditService');
const { createBackup } = require('../services/backupService');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

const getSecurityStatus = asyncHandler(async (req, res) => {
  const [emailStatus, auditChain, adminsCount, disabledAccounts] = await Promise.all([
    verifyEmailConfig(),
    verifyAuditChain(),
    User.countDocuments({ role: 'admin', isActive: true }),
    User.countDocuments({ isActive: false }),
  ]);

  return sendSuccess(res, {
    data: {
      stepUp: getStepUpStatus(req.user),
      isOwner: Boolean(req.user.isOwner),
      smtp: emailStatus,
      auditIntegrity: auditChain,
      summary: {
        activeAdmins: adminsCount,
        disabledAccounts,
      },
    },
  });
});

const setupStepUp = asyncHandler(async (req, res) => {
  const { loginPassword, newStepUpPassword, confirmStepUpPassword } = req.body;
  if (confirmStepUpPassword !== undefined && newStepUpPassword !== confirmStepUpPassword) {
    throw new AppError('Step-up passwords do not match.', 400, 'STEP_UP_MISMATCH');
  }
  const status = await setOrChangeStepUpPassword({
    userId: req.user._id,
    loginPassword,
    newStepUpPassword,
    req,
  });
  return sendSuccess(res, {
    message: 'Step-up Security password configured successfully.',
    data: { stepUp: status },
  });
});

const changeStepUp = asyncHandler(async (req, res) => {
  const { currentStepUpPassword, newStepUpPassword, confirmStepUpPassword } = req.body;
  if (confirmStepUpPassword !== undefined && newStepUpPassword !== confirmStepUpPassword) {
    throw new AppError('New Step-up passwords do not match.', 400, 'STEP_UP_MISMATCH');
  }
  const status = await setOrChangeStepUpPassword({
    userId: req.user._id,
    currentStepUpPassword,
    newStepUpPassword,
    req,
  });
  return sendSuccess(res, {
    message: 'Step-up Security password updated successfully.',
    data: { stepUp: status },
  });
});

const verifyStepUp = asyncHandler(async (req, res) => {
  const { stepUpPassword } = req.body;
  const result = await verifyStepUpPassword({
    userId: req.user._id,
    stepUpPassword,
    req,
    issueToken: true,
  });
  return sendSuccess(res, {
    message: 'Step-up verification successful.',
    data: {
      verified: true,
      stepUpToken: result.stepUpToken,
      expiresInSeconds: 300,
    },
  });
});

/**
 * High-impact Owner/Super Admin ONLY system reset.
 * Always creates a safety backup first and STRICTLY preserves AuditLog records and immutability.
 */
const systemReset = asyncHandler(async (req, res) => {
  const { modules = [], confirmPhrase } = req.body;
  if (confirmPhrase !== 'RESET APEXCORE') {
    throw new AppError('Please type "RESET APEXCORE" exactly to confirm this high-impact operation.', 400, 'CONFIRMATION_REQUIRED');
  }

  const safetyBackup = await createBackup({
    actor: req.user,
    triggerType: 'pre_restore',
    notes: 'Automatic safety backup prior to Owner system reset.',
    retentionProtected: true,
    req,
  });

  const MODULE_MAP = {
    notifications: [Notification],
    requests: [Request],
    feedback: [Feedback],
    tests: [Test, Result],
    policies: [Policy, PolicyAcknowledgement],
    projects: [Project, ProjectMembership],
    teams: [Team],
    departments: [Department],
  };

  const cleared = [];
  for (const key of modules) {
    if (MODULE_MAP[key]) {
      for (const Model of MODULE_MAP[key]) {
        await Model.deleteMany({});
      }
      cleared.push(key);
    }
  }

  await logAudit({
    actor: req.user,
    action: 'OWNER_SYSTEM_RESET',
    resourceType: 'System',
    resourceId: 'apexcore_ops',
    description: `Owner executed scoped system reset on modules [${cleared.join(', ') || 'none'}]. Audit History strictly preserved.`,
    metadata: { clearedModules: cleared, safetyBackupId: safetyBackup.backupId, auditHistoryPreserved: true },
    req,
  });

  return sendSuccess(res, {
    message: 'Scoped system reset completed. Audit History was strictly preserved.',
    data: {
      clearedModules: cleared,
      safetyBackupId: safetyBackup.backupId,
      auditHistoryPreserved: true,
    },
  });
});

module.exports = {
  getSecurityStatus,
  setupStepUp,
  changeStepUp,
  verifyStepUp,
  systemReset,
};
