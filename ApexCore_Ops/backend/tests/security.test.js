const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');
const { verifyAuditChain } = require('../services/auditService');

describe('Step-up Security, Audit Immutability, Policy Versioning & Owner Safeguards', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('enforces 5-attempt Step-up lockout and blocks matching login password', async () => {
    const dept = await createTestDepartment();
    const admin = await createTestAccount({
      name: 'Admin', email: 'a@fl.local', username: 'admin', role: 'admin',
      password: 'LoginPass@123', department: dept, employeeId: 'FL-0001',
    });

    // Cannot set Step-up equal to login password
    const sameRes = await request(app)
      .post('/api/security/step-up/setup')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        loginPassword: 'LoginPass@123',
        newStepUpPassword: 'LoginPass@123',
        confirmStepUpPassword: 'LoginPass@123',
      });
    assert.equal(sameRes.status, 400);
    assert.equal(sameRes.body.code, 'STEP_UP_MUST_DIFFER');

    // Configure distinct Step-up password
    const setupRes = await request(app)
      .post('/api/security/step-up/setup')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        loginPassword: 'LoginPass@123',
        newStepUpPassword: 'StepUpOnly@456',
        confirmStepUpPassword: 'StepUpOnly@456',
      });
    assert.equal(setupRes.status, 200);

    // 4 wrong attempts show remaining attempts 4 -> 1
    for (let i = 1; i <= 4; i += 1) {
      const fail = await request(app)
        .post('/api/security/step-up/verify')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ stepUpPassword: 'WrongSecret@000' });
      assert.equal(fail.status, 403);
      assert.equal(fail.body.details.remainingAttempts, 5 - i);
    }

    // 5th wrong attempt triggers 5-minute lockout (423)
    const lock = await request(app)
      .post('/api/security/step-up/verify')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ stepUpPassword: 'WrongSecret@000' });
    assert.equal(lock.status, 423);
    assert.equal(lock.body.code, 'STEP_UP_LOCKED');

    // Even valid secret rejected during active lockout
    const duringLock = await request(app)
      .post('/api/security/step-up/verify')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ stepUpPassword: 'StepUpOnly@456' });
    assert.equal(duringLock.status, 423);
  });

  it('prevents AuditLog modification/deletion and verifies SHA-256 hash chain', async () => {
    const dept = await createTestDepartment();
    const admin = await createTestAccount({
      name: 'Owner', email: 'o@fl.local', username: 'owner', role: 'admin', isOwner: true,
      stepUpPassword: 'OwnerStepUp@999', department: dept, employeeId: 'FL-0001',
    });

    await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ name: 'Security Ops', code: 'SEC' });

    const countBefore = await models.AuditLog.countDocuments();
    assert.ok(countBefore >= 1);

    await assert.rejects(() => models.AuditLog.updateMany({}, { $set: { action: 'TAMPERED' } }), /AUDIT_LOG_IMMUTABLE/);
    await assert.rejects(() => models.AuditLog.deleteMany({}), /AUDIT_LOG_IMMUTABLE/);

    const chain = await verifyAuditChain();
    assert.equal(chain.valid, true);

    // Owner reset preserves AuditLog strictly
    const ordinaryAdmin = await createTestAccount({
      name: 'OrdAdmin', email: 'oa@fl.local', username: 'ord.admin', role: 'admin', isOwner: false,
      stepUpPassword: 'OrdStepUp@123', department: dept, employeeId: 'FL-0002',
    });
    const blockedReset = await request(app)
      .post('/api/security/system-reset')
      .set('Authorization', `Bearer ${ordinaryAdmin.token}`)
      .set('X-Step-Up-Password', ordinaryAdmin.stepUpPassword)
      .send({ modules: ['notifications'], confirmPhrase: 'RESET APEXCORE' });
    assert.equal(blockedReset.status, 403);

    const ownerReset = await request(app)
      .post('/api/security/system-reset')
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ modules: ['notifications'], confirmPhrase: 'RESET APEXCORE' });
    assert.equal(ownerReset.status, 200);
    assert.equal(ownerReset.body.data.auditHistoryPreserved, true);
    assert.ok((await models.AuditLog.countDocuments()) >= countBefore);
  });

  it('bumps policy version on update and resets active acknowledgement while keeping history', async () => {
    const dept = await createTestDepartment();
    const admin = await createTestAccount({
      name: 'Admin', email: 'a@fl.local', username: 'admin', role: 'admin',
      stepUpPassword: 'StepUp@123', department: dept, employeeId: 'FL-0001',
    });
    const emp = await createTestAccount({
      name: 'Emp', email: 'e@fl.local', username: 'emp', role: 'employee',
      department: dept, employeeId: 'FL-0002',
    });

    const pol = await request(app)
      .post('/api/policies')
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ title: 'Security Policy', code: 'POL-SEC', content: 'Version 1 rules and requirements.', status: 'published' });
    assert.equal(pol.status, 201);
    const polId = pol.body.data.policy._id;

    // Acknowledge v1
    await request(app).post(`/api/policies/${polId}/acknowledge`).set('Authorization', `Bearer ${emp.token}`);

    let empList = await request(app).get('/api/policies').set('Authorization', `Bearer ${emp.token}`);
    assert.equal(empList.body.data.policies[0].acknowledgedCurrentVersion, true);

    // Update policy content -> bumps to v2, resets active acknowledgement
    const upd = await request(app)
      .patch(`/api/policies/${polId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ content: 'Updated Version 2 mandatory security rules.' });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.policy.version, 2);

    empList = await request(app).get('/api/policies').set('Authorization', `Bearer ${emp.token}`);
    assert.equal(empList.body.data.policies[0].acknowledgedCurrentVersion, false);

    // Historical v1 acknowledgement row still exists!
    const allAcks = await models.PolicyAcknowledgement.find({ policy: polId }).lean();
    assert.equal(allAcks.length, 1);
    assert.equal(allAcks[0].policyVersion, 1);
  });
});
