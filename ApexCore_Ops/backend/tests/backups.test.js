const fs = require('fs');
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('AES-256-GCM Backup, Tamper Detection, Restore & Min-Keep Policy', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('creates encrypted backup, verifies integrity, detects tampering, restores data safely while preserving Audit History, and enforces min-keep', async () => {
    const dept = await createTestDepartment('OPS', 'Operations');
    const admin = await createTestAccount({
      name: 'Owner', email: 'owner@fl.local', username: 'owner', role: 'admin', isOwner: true,
      stepUpPassword: 'OwnerStepUp@123', department: dept, employeeId: 'FL-0001',
    });

    // Create sample department to verify restore actually recovers lost records
    await models.Department.create({ name: 'Recovery Target Dept', code: 'REC' });

    // 1. Create backup #1
    const b1Res = await request(app)
      .post('/api/backups')
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ notes: 'Baseline backup' });
    assert.equal(b1Res.status, 201);
    const b1 = b1Res.body.data.backup;
    assert.equal(b1.algorithm, 'aes-256-gcm');

    // Verify encrypted file does NOT expose plaintext JSON
    const rawDisk = fs.readFileSync(b1.storagePath);
    assert.ok(!rawDisk.toString('utf8').includes('Recovery Target Dept'));

    // 2. Verify backup #1 passes
    const verOk = await request(app)
      .post(`/api/backups/${b1._id}/verify`)
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(verOk.status, 200);
    assert.equal(verOk.body.data.valid, true);

    // 3. Delete department, then restore backup #1 -> department returns & Audit History preserved!
    const auditCountBefore = await models.AuditLog.countDocuments();
    await models.Department.deleteOne({ code: 'REC' });
    assert.equal(await models.Department.findOne({ code: 'REC' }), null);

    const restoreRes = await request(app)
      .post(`/api/backups/${b1._id}/restore`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword);
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.data.auditHistoryPreserved, true);
    assert.ok(await models.Department.findOne({ code: 'REC' }));
    assert.ok((await models.AuditLog.countDocuments()) > auditCountBefore);

    // 4. Min-keep enforcement (BACKUP_MIN_KEEP=2 in test helper)
    const allBackups = await models.Backup.find().lean();
    assert.equal(allBackups.length, 2); // b1 + pre_restore safety backup
    const delBlocked = await request(app)
      .delete(`/api/backups/${b1._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword);
    assert.equal(delBlocked.status, 409);
    assert.equal(delBlocked.body.code, 'BACKUP_MIN_KEEP_VIOLATION');

    // 5. Tamper detection: flip one byte in encrypted backup file
    const tampered = Buffer.from(rawDisk);
    tampered[0] = tampered[0] ^ 0xff;
    fs.writeFileSync(b1.storagePath, tampered);

    const verFail = await request(app)
      .post(`/api/backups/${b1._id}/verify`)
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(verFail.status, 422);
    assert.equal(verFail.body.code, 'BACKUP_TAMPERED');
  });
});
