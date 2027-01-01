const AuditLog = require('../models/AuditLog');
const { SENSITIVE_FIELDS } = require('../utils/constants');
const { sha256 } = require('../utils/generateToken');

const SENSITIVE_SET = new Set(SENSITIVE_FIELDS.map((f) => f.toLowerCase()));

function scrubSensitive(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && typeof value.toHexString === 'function') {
    return value.toHexString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitive(item, depth + 1));
  }
  if (typeof value === 'object') {
    const plain = typeof value.toObject === 'function' ? value.toObject() : value;
    const output = {};
    for (const [key, val] of Object.entries(plain)) {
      if (SENSITIVE_SET.has(key.toLowerCase())) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = scrubSensitive(val, depth + 1);
      }
    }
    return output;
  }
  return value;
}

function computeEntryHash(payload) {
  const canonical = JSON.stringify({
    previousHash: payload.previousHash,
    timestamp: payload.timestamp instanceof Date ? payload.timestamp.toISOString() : payload.timestamp,
    actor: payload.actor ? String(payload.actor) : null,
    action: payload.action,
    resourceType: payload.resourceType,
    resourceId: payload.resourceId,
    description: payload.description,
    status: payload.status,
    before: payload.before,
    after: payload.after,
  });
  return sha256(canonical);
}

async function logAudit({
  actor = null,
  action,
  resourceType,
  resourceId = '',
  description,
  before = null,
  after = null,
  metadata = {},
  status = 'success',
  req = null,
}) {
  const sanitizedBefore = scrubSensitive(before);
  const sanitizedAfter = scrubSensitive(after);
  const sanitizedMeta = scrubSensitive(metadata);

  const actorId = actor && actor._id ? actor._id : null;
  const actorName = actor?.name || 'System';
  const actorEmail = actor?.email || '';
  const actorRole = actor?.role || 'system';
  const ipAddress = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || '';
  const userAgent = String(req?.headers?.['user-agent'] || '').slice(0, 300);

  // Retry up to 3 times if concurrent writers collide on the latest hash chain link
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const latest = await AuditLog.findOne().sort({ timestamp: -1, _id: -1 }).select('entryHash').lean();
      const previousHash = latest?.entryHash || 'GENESIS';
      const timestamp = new Date();
      const payload = {
        actor: actorId,
        actorName,
        actorEmail,
        actorRole,
        action: String(action || 'EVENT').toUpperCase(),
        resourceType: String(resourceType || 'System'),
        resourceId: String(resourceId || ''),
        description: String(description || action || '').slice(0, 1000),
        before: sanitizedBefore,
        after: sanitizedAfter,
        metadata: sanitizedMeta,
        ipAddress,
        userAgent,
        status,
        previousHash,
        timestamp,
      };
      payload.entryHash = computeEntryHash(payload);
      return await AuditLog.create(payload);
    } catch (err) {
      if (err?.code === 11000 && attempt < 2) continue;
      console.error('[AuditService] Failed to write audit log:', err.message);
      return null;
    }
  }
  return null;
}

async function verifyAuditChain() {
  const logs = await AuditLog.find().sort({ timestamp: 1, _id: 1 }).lean();
  let expectedPrev = 'GENESIS';
  for (let i = 0; i < logs.length; i += 1) {
    const entry = logs[i];
    if (entry.previousHash !== expectedPrev) {
      return { valid: false, totalChecked: i + 1, brokenAtId: String(entry._id), reason: 'previousHash mismatch' };
    }
    const recomputed = computeEntryHash(entry);
    if (recomputed !== entry.entryHash) {
      return { valid: false, totalChecked: i + 1, brokenAtId: String(entry._id), reason: 'entryHash mismatch' };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, totalChecked: logs.length, latestHash: expectedPrev };
}

module.exports = { logAudit, scrubSensitive, verifyAuditChain, computeEntryHash };
