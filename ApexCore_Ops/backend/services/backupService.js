const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Backup = require('../models/Backup');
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
const config = require('../config/environment');
const { generateReferenceCode, sha256 } = require('../utils/generateToken');
const { AppError } = require('../utils/responseHandler');
const { logAudit } = require('./auditService');

// Operational collections backed up & restorable.
// AuditLog is intentionally excluded from restore overwrites so immutable audit history is ALWAYS preserved.
const BACKUP_MODELS = [
  { name: 'users', model: User },
  { name: 'departments', model: Department },
  { name: 'teams', model: Team },
  { name: 'employees', model: Employee },
  { name: 'projects', model: Project },
  { name: 'projectmemberships', model: ProjectMembership },
  { name: 'tests', model: Test },
  { name: 'results', model: Result },
  { name: 'policies', model: Policy },
  { name: 'policyacknowledgements', model: PolicyAcknowledgement },
  { name: 'requests', model: Request },
  { name: 'feedbacks', model: Feedback },
  { name: 'notifications', model: Notification },
];

function deriveKey() {
  return crypto.createHash('sha256').update(String(config.backup.encryptionKey)).digest();
}

function ensureBackupDir() {
  if (!fs.existsSync(config.backup.dir)) {
    fs.mkdirSync(config.backup.dir, { recursive: true });
  }
}

function reviveDatesAndIds(value) {
  if (Array.isArray(value)) return value.map(reviveDatesAndIds);
  if (value && typeof value === 'object') {
    if (value.__type === 'ObjectId' && typeof value.value === 'string') {
      return new mongoose.Types.ObjectId(value.value);
    }
    if (value.__type === 'Date' && typeof value.value === 'string') {
      return new Date(value.value);
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = reviveDatesAndIds(v);
    }
    return out;
  }
  return value;
}

function serializeDocs(docs) {
  return JSON.stringify(docs, function replacer(key, val) {
    const raw = this ? this[key] : val;
    if (raw instanceof Date) {
      return { __type: 'Date', value: raw.toISOString() };
    }
    if (raw && typeof raw === 'object' && typeof raw.toHexString === 'function') {
      return { __type: 'ObjectId', value: raw.toHexString() };
    }
    return val;
  });
}

async function createBackup({ actor = null, triggerType = 'manual', notes = '', retentionProtected = false, req = null } = {}) {
  ensureBackupDir();

  const snapshot = {};
  const recordCounts = {};
  for (const { name, model } of BACKUP_MODELS) {
    // Include select:false fields so password hashes & security fields survive disaster recovery
    const docs = await model.collection.find({}).toArray();
    snapshot[name] = docs;
    recordCounts[name] = docs.length;
  }

  const plaintextPayload = serializeDocs({
    schemaVersion: '1.0',
    app: 'FULLNESS LABS – ApexCore Ops',
    createdAt: new Date().toISOString(),
    collections: BACKUP_MODELS.map((m) => m.name),
    data: snapshot,
  });

  const plaintextBuffer = Buffer.from(plaintextPayload, 'utf8');
  const plaintextChecksum = sha256(plaintextBuffer);

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ciphertextChecksum = sha256(encrypted);

  const backupId = generateReferenceCode('BKP', 4);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `apexcore-${stamp}-${backupId}.enc`;
  const storagePath = path.join(config.backup.dir, filename);

  fs.writeFileSync(storagePath, encrypted, { mode: 0o600 });

  const backup = await Backup.create({
    backupId,
    filename,
    storagePath,
    sizeBytes: encrypted.length,
    algorithm: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertextChecksum,
    plaintextChecksum,
    collections: BACKUP_MODELS.map((m) => m.name),
    recordCounts,
    triggerType,
    status: 'completed',
    retentionProtected: Boolean(retentionProtected),
    createdBy: actor?._id || null,
    notes: String(notes || '').slice(0, 500),
  });

  await logAudit({
    actor,
    action: 'BACKUP_CREATED',
    resourceType: 'Backup',
    resourceId: String(backup._id),
    description: `Encrypted AES-256-GCM backup ${backupId} created (${triggerType}).`,
    after: { backupId, filename, sizeBytes: encrypted.length, recordCounts, triggerType },
    req,
  });

  return backup;
}

function decryptBackupBuffer(backup) {
  const resolved = path.resolve(backup.storagePath);
  const allowedBase = path.resolve(config.backup.dir);
  if (!resolved.startsWith(allowedBase + path.sep)) {
    throw new AppError('Invalid backup storage path detected.', 400, 'INVALID_BACKUP_PATH');
  }
  if (!fs.existsSync(resolved)) {
    throw new AppError('Backup file is missing from storage.', 404, 'BACKUP_FILE_MISSING');
  }

  const encrypted = fs.readFileSync(resolved);
  const actualCipherChecksum = sha256(encrypted);
  if (actualCipherChecksum !== backup.ciphertextChecksum) {
    throw new AppError(
      'Backup integrity check failed: ciphertext checksum mismatch (possible tampering detected).',
      422,
      'BACKUP_TAMPERED'
    );
  }

  let decrypted;
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      deriveKey(),
      Buffer.from(backup.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(backup.authTag, 'hex'));
    decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  } catch {
    throw new AppError(
      'Backup decryption or GCM authentication tag verification failed (tampered or wrong encryption key).',
      422,
      'BACKUP_AUTH_TAG_FAILED'
    );
  }

  const actualPlainChecksum = sha256(decrypted);
  if (actualPlainChecksum !== backup.plaintextChecksum) {
    throw new AppError(
      'Backup integrity check failed: plaintext checksum mismatch.',
      422,
      'BACKUP_CHECKSUM_MISMATCH'
    );
  }

  return reviveDatesAndIds(JSON.parse(decrypted.toString('utf8')));
}

async function verifyBackup(backupId, { actor = null, req = null } = {}) {
  const backup = await Backup.findById(backupId);
  if (!backup) throw new AppError('Backup not found', 404, 'NOT_FOUND');

  try {
    const payload = decryptBackupBuffer(backup);
    backup.status = 'verified';
    backup.verifiedAt = new Date();
    await backup.save();

    await logAudit({
      actor,
      action: 'BACKUP_VERIFIED',
      resourceType: 'Backup',
      resourceId: String(backup._id),
      description: `Backup ${backup.backupId} integrity verified successfully.`,
      metadata: { collections: payload.collections?.length || 0 },
      req,
    });

    return {
      valid: true,
      backup,
      verifiedAt: backup.verifiedAt,
      collections: payload.collections,
    };
  } catch (err) {
    backup.status = 'corrupted';
    await backup.save();

    await logAudit({
      actor,
      action: 'BACKUP_VERIFICATION_FAILED',
      resourceType: 'Backup',
      resourceId: String(backup._id),
      description: `Backup ${backup.backupId} verification FAILED: ${err.message}`,
      status: 'failure',
      req,
    });
    throw err;
  }
}

async function restoreBackup(backupId, { actor = null, req = null } = {}) {
  const backup = await Backup.findById(backupId);
  if (!backup) throw new AppError('Backup not found', 404, 'NOT_FOUND');

  // Step 1: Verify cryptographic integrity BEFORE modifying any database records
  const payload = decryptBackupBuffer(backup);
  if (!payload || !payload.data || typeof payload.data !== 'object') {
    throw new AppError('Invalid backup payload structure.', 422, 'INVALID_BACKUP_PAYLOAD');
  }

  // Step 2: Create a pre-restore safety snapshot so restoration is reversible
  const safetyBackup = await createBackup({
    actor,
    triggerType: 'pre_restore',
    notes: `Automatic safety snapshot created before restoring ${backup.backupId}`,
    retentionProtected: true,
    req,
  });

  // Step 3: Restore operational collections ONLY. AuditLog is NEVER dropped, cleared, or overwritten!
  const restoredCounts = {};
  for (const { name, model } of BACKUP_MODELS) {
    const docs = payload.data[name];
    if (!Array.isArray(docs)) continue;

    await model.collection.deleteMany({});
    if (docs.length > 0) {
      await model.collection.insertMany(docs, { ordered: false });
    }
    restoredCounts[name] = docs.length;
  }

  // Preserve backup metadata record status
  await Backup.findByIdAndUpdate(backup._id, {
    status: 'restored',
    restoredAt: new Date(),
  });

  await logAudit({
    actor,
    action: 'BACKUP_RESTORED',
    resourceType: 'Backup',
    resourceId: String(backup._id),
    description: `Restored backup ${backup.backupId}. Audit History preserved intact. Safety backup: ${safetyBackup.backupId}.`,
    after: { restoredBackupId: backup.backupId, safetyBackupId: safetyBackup.backupId, restoredCounts },
    req,
  });

  return {
    restoredBackupId: backup.backupId,
    safetyBackupId: safetyBackup.backupId,
    restoredCounts,
    auditHistoryPreserved: true,
  };
}

async function deleteBackup(backupId, { actor = null, req = null } = {}) {
  const backup = await Backup.findById(backupId);
  if (!backup) throw new AppError('Backup not found', 404, 'NOT_FOUND');

  if (backup.retentionProtected) {
    throw new AppError(
      'This backup is marked as retention-protected and cannot be deleted.',
      409,
      'BACKUP_PROTECTED'
    );
  }

  const totalRetained = await Backup.countDocuments({ status: { $ne: 'failed' } });
  if (totalRetained <= config.backup.minKeep) {
    throw new AppError(
      `Minimum-keep policy requires retaining at least ${config.backup.minKeep} backups. Create a newer backup before deleting.`,
      409,
      'BACKUP_MIN_KEEP_VIOLATION'
    );
  }

  if (backup.storagePath && fs.existsSync(backup.storagePath)) {
    fs.unlinkSync(backup.storagePath);
  }
  await Backup.deleteOne({ _id: backup._id });

  await logAudit({
    actor,
    action: 'BACKUP_DELETED',
    resourceType: 'Backup',
    resourceId: String(backup._id),
    description: `Deleted backup ${backup.backupId}.`,
    before: { backupId: backup.backupId, filename: backup.filename },
    req,
  });

  return { deleted: true, backupId: backup.backupId };
}

module.exports = {
  createBackup,
  verifyBackup,
  restoreBackup,
  deleteBackup,
  decryptBackupBuffer,
  BACKUP_MODELS,
};
