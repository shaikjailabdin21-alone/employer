const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('Role-Based Access Control & Employee Privacy', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('enforces strict backend boundaries for Admin, HR, Team Leader, and Employee', async () => {
    const dept = await createTestDepartment();
    const teamA = await models.Team.create({ name: 'Team Alpha', code: 'ALP', department: dept._id });
    const teamB = await models.Team.create({ name: 'Team Beta', code: 'BET', department: dept._id });

    const admin = await createTestAccount({
      name: 'Admin', email: 'a@fl.local', username: 'admin', role: 'admin',
      stepUpPassword: 'StepUp@123', department: dept, employeeId: 'FL-1001',
    });
    const hr = await createTestAccount({
      name: 'HR', email: 'hr@fl.local', username: 'hr.user', role: 'hr',
      department: dept, employeeId: 'FL-1002',
    });
    const tl = await createTestAccount({
      name: 'TL Alpha', email: 'tl@fl.local', username: 'tl.alpha', role: 'team_leader',
      department: dept, employeeId: 'FL-1003', team: teamA,
    });
    const empA = await createTestAccount({
      name: 'Emp Alpha', email: 'ea@fl.local', username: 'emp.alpha', role: 'employee',
      department: dept, employeeId: 'FL-1004', team: teamA,
    });
    const empB = await createTestAccount({
      name: 'Emp Beta', email: 'eb@fl.local', username: 'emp.beta', role: 'employee',
      department: dept, employeeId: 'FL-1005', team: teamB,
    });

    // HR can view employees & departments (read-only), but CANNOT edit, access audit, backups, or security
    assert.equal((await request(app).get('/api/employees').set('Authorization', `Bearer ${hr.token}`)).status, 200);
    assert.equal((await request(app).patch(`/api/employees/${empA.employee._id}`).set('Authorization', `Bearer ${hr.token}`).send({ designation: 'Hacked' })).status, 403);
    assert.equal((await request(app).get('/api/audit').set('Authorization', `Bearer ${hr.token}`)).status, 403);
    assert.equal((await request(app).get('/api/backups').set('Authorization', `Bearer ${hr.token}`)).status, 403);
    assert.equal((await request(app).get('/api/security/status').set('Authorization', `Bearer ${hr.token}`)).status, 403);

    // Team Leader sees ONLY Team Alpha members, NOT Team Beta
    const tlEmps = await request(app).get('/api/employees').set('Authorization', `Bearer ${tl.token}`);
    assert.equal(tlEmps.status, 200);
    const tlIds = tlEmps.body.data.employees.map((e) => e.employeeId);
    assert.ok(tlIds.includes('FL-1004'));
    assert.ok(!tlIds.includes('FL-1005'));
    assert.equal((await request(app).get(`/api/employees/${empB.employee._id}`).set('Authorization', `Bearer ${tl.token}`)).status, 403);

    // Employee CANNOT view company-wide employees or another employee's record
    assert.equal((await request(app).get('/api/employees').set('Authorization', `Bearer ${empA.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/employees/${empB.employee._id}`).set('Authorization', `Bearer ${empA.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/employees/${empA.employee._id}`).set('Authorization', `Bearer ${empA.token}`)).status, 200);

    // Confidential feedback privacy: EmpA submits, ONLY Admin & EmpA can read; HR & TL & EmpB CANNOT
    const fb = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${empA.token}`)
      .send({ category: 'ethics', subject: 'Private concern', message: 'Sensitive confidential details here.' });
    assert.equal(fb.status, 201);
    const fbId = fb.body.data.feedback._id;

    assert.equal((await request(app).get(`/api/feedback/${fbId}`).set('Authorization', `Bearer ${hr.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/feedback/${fbId}`).set('Authorization', `Bearer ${tl.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/feedback/${fbId}`).set('Authorization', `Bearer ${empB.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/feedback/${fbId}`).set('Authorization', `Bearer ${empA.token}`)).status, 200);
    assert.equal((await request(app).get(`/api/feedback/${fbId}`).set('Authorization', `Bearer ${admin.token}`)).status, 200);

    // Audit log must NOT leak confidential feedback body
    const auditText = JSON.stringify(await models.AuditLog.find({ action: 'FEEDBACK_SUBMITTED' }).lean());
    assert.ok(!auditText.includes('Sensitive confidential details here'));
  });
});
